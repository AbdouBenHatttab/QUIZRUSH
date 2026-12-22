# QuizRush — support de présentation orale

Durée visée : 8 à 10 minutes de présentation, puis démonstration.

---

## Plan de l'exposé

1. L'application en une phrase
2. Le problème traité
3. L'architecture
4. Pourquoi Redis
5. Le multijoueur
6. Le chronomètre
7. Le calcul des scores
8. Le classement
9. La structure de la base
10. Démonstration à deux navigateurs

---

## 1. L'application en une phrase

QuizRush est un quiz multijoueur en temps réel : plusieurs joueurs rejoignent
un salon avec un code à six caractères, répondent aux mêmes questions en même
temps, et marquent d'autant plus de points qu'ils répondent vite.

Toute la base de données est Redis. Il n'y a aucune base relationnelle dans
le projet.

## 2. Le problème traité

Trois difficultés techniques :

- **La vitesse.** À chaque réponse il faut enregistrer le choix, recalculer le
  score et renvoyer le classement à tout le monde. Si la base met 50 ms, le
  jeu devient mou.
- **La concurrence.** Deux joueurs peuvent cliquer en même temps sur la
  dernière place d'un salon, ou envoyer deux réponses à la même question.
- **Des données jetables.** Un salon vit cinq minutes. Le garder pour toujours
  n'a aucun intérêt, et le supprimer à la main est source de bugs.

## 3. L'architecture

Trois conteneurs Docker :

```
React (port 5173)  ->  FastAPI (port 8000)  ->  Redis (port 6379)
      HTTP + WebSocket            redis-py asyncio
```

- Le navigateur n'utilise que des URL relatives (`/api`, `/ws`), le proxy Vite
  les redirige vers le backend. Rien n'est codé en dur.
- Le backend est **la seule autorité** : il choisit les questions, fixe la date
  limite, calcule les points.
- Le WebSocket ne sert qu'au transport. L'état du jeu est dans Redis.

## 4. Pourquoi Redis

Quatre arguments, dans cet ordre :

1. **Les données sont en mémoire** : lecture et écriture en moins d'une
   milliseconde, ce qui convient à un jeu temps réel.
2. **Les structures correspondent exactement au besoin.** Un classement est un
   ensemble trié par score : c'est la définition du Sorted Set. Je n'ai pas eu
   à traduire mon modèle, la structure existait déjà.
3. **`EXPIRE` gère le nettoyage.** Un salon inactif disparaît tout seul au bout
   de 30 minutes. Aucun script de maintenance à écrire.
4. **Les opérations sont atomiques**, et les scripts Lua permettent de vérifier
   et modifier l'état en une seule opération indivisible.

Bonus : le Pub/Sub est intégré, je n'ai pas eu besoin d'un outil de messagerie
séparé.

## 5. Comment fonctionne le multijoueur

- Chaque joueur ouvre un WebSocket sur `/ws/{code}`.
- Le serveur vérifie le jeton de session et l'appartenance au salon
  (`SISMEMBER`), puis enregistre la connexion en mémoire.
- Quand un événement se produit, le serveur fait un `PUBLISH` sur le canal
  `room:{code}:events`. Un abonné `PSUBSCRIBE room:*:events` retransmet le
  message à tous les sockets du salon.
- **Pourquoi passer par Redis plutôt qu'envoyer directement ?** Parce que la
  logique de jeu est ainsi découplée du transport, et que l'application
  pourrait être dupliquée sans changer le code.
- Pub/Sub ne garde rien : si un joueur est déconnecté au mauvais moment, il
  rate le message. C'est pour cela que l'état complet est dans des clés Redis
  normales. À la reconnexion, le serveur relit tout et renvoie la question en
  cours, le temps restant et le classement.

## 6. Comment fonctionne le chronomètre

- Le serveur calcule `deadline = maintenant + temps_par_question` et la stocke
  dans `room:{code}:deadline`.
- Il envoie aux joueurs la deadline **et sa propre heure**. Chaque navigateur
  calcule le décalage avec son horloge locale, donc tout le monde voit le même
  temps restant, même si une machine est mal réglée.
- Le navigateur n'envoie jamais son temps de réponse. Le serveur le mesure
  lui-même à partir de l'instant où la réponse arrive.
- La question se termine quand la deadline est atteinte **ou** quand tous les
  joueurs ont répondu, selon ce qui arrive en premier.

## 7. Comment sont calculés les scores

```
Bonne réponse  : 100 + arrondi(100 × temps_restant / temps_total)
Mauvaise       : -25
Sans réponse   : 0
```

Avec un chronomètre de 15 secondes :

| Temps de réponse | Points |
|---|---|
| 0 s | 200 |
| 3 s | 180 |
| 5 s | 167 |
| 8 s | 147 |
| 10 s | 133 |
| 14 s | 107 |

Le calcul est fait dans `score_service.compute_points`, côté serveur
uniquement. L'interface affiche les points encore disponibles qui descendent de
200 à 100, mais c'est purement visuel.

## 8. Comment Redis tient le classement

Deux Sorted Sets :

- `room:{code}:scores` — le classement de la partie en cours.
- `leaderboard:global` — le cumul de toutes les parties.

Après chaque réponse : `ZINCRBY room:ABC123:scores 187 abc123`.
Pour afficher : `ZREVRANGE room:ABC123:scores 0 -1 WITHSCORES`.

Redis garde le tri à jour tout seul. Il n'y a pas de `ORDER BY` à exécuter, pas
d'index à maintenir, et la position d'un joueur s'obtient directement avec
`ZREVRANK`.

## 9. Comment la base est structurée

| Structure | Exemple de clé | Ce qu'elle contient |
|---|---|---|
| Hash | `user:{id}` | profil du joueur |
| Hash | `room:{code}` | configuration et statut du salon |
| Hash | `question:{id}` | énoncé, options, bonne réponse |
| Set | `room:{code}:players` | joueurs présents |
| Set | `questions:{cat}:{diff}` | index des questions |
| Set | `room:{code}:question:{i}:answered` | joueurs ayant déjà répondu |
| List | `room:{code}:questions` | ordre des questions de la partie |
| List | `user:{id}:history` | 50 dernières parties |
| Sorted Set | `room:{code}:scores` | classement de la partie |
| Sorted Set | `leaderboard:global` | classement global |
| String | `room:{code}:deadline` | date limite de la question |
| Pub/Sub | `room:{code}:events` | événements temps réel |

315 questions réelles en français : 7 catégories × 3 difficultés × 15
questions, importées une seule fois par `seed.py`.

## 10. Démonstration avec deux navigateurs

Préparation (avant la soutenance) :

```powershell
cd C:\Users\abdou\Downloads\QuizRush
docker compose up --build -d
docker compose ps        # vérifier que les trois services sont "healthy"
```

Ouvrir trois fenêtres :

1. Fenêtre 1 — navigateur, http://localhost:5173
2. Fenêtre 2 — navigateur privé, http://localhost:5173
3. Fenêtre 3 — terminal avec `docker exec -it quizrush-redis redis-cli`

Déroulé :

1. Fenêtre 1 : pseudo « Abdou », avatar, **Créer une partie**, choisir une
   catégorie, créer le salon. Montrer le code.
2. Fenêtre 3 : `HGETALL room:XXXXXX` — le salon existe déjà dans Redis.
3. Fenêtre 2 : pseudo « Sarra », saisir le code, **Rejoindre**. Montrer que la
   fenêtre 1 affiche le nouveau joueur **sans rechargement**.
4. Fenêtre 3 : `SMEMBERS room:XXXXXX:players` puis
   `SCARD room:XXXXXX:players` — les deux joueurs sont bien là.
5. Fenêtre 1 : **Lancer la partie**. Montrer que le compte à rebours 3-2-1-GO
   est identique dans les deux fenêtres.
6. Pendant une question, fenêtre 3 :
   `GET room:XXXXXX:deadline` puis `TTL room:XXXXXX:deadline`.
7. Répondre très vite dans la fenêtre 1, plus lentement dans la fenêtre 2.
   Montrer la différence de points à la révélation.
8. Fenêtre 3 : `ZREVRANGE room:XXXXXX:scores 0 -1 WITHSCORES`.
9. Fenêtre 3 : `LRANGE room:XXXXXX:questions 0 -1` — l'ordre des questions,
   identique pour les deux joueurs.
10. Recharger la page (F5) dans la fenêtre 2 en pleine question : le joueur
    retrouve la question et le temps restant. C'est la preuve que l'état est
    dans Redis et non dans le navigateur.
11. Terminer la partie. Montrer le podium, puis dans la fenêtre 3 :
    `ZREVRANGE leaderboard:global 0 9 WITHSCORES` et
    `LRANGE user:{id}:history 0 2`.
12. Montrer `TTL room:XXXXXX:scores` (positif, donnée temporaire) et
    `TTL user:{id}` (-1, donnée permanente).

Astuce : dans un quatrième terminal, lancer
`docker exec -it quizrush-redis redis-cli PSUBSCRIBE "room:*:events"` pour voir
les événements défiler en direct pendant la partie.

---

# 20 questions possibles du professeur

**1. Pourquoi Redis plutôt que MySQL ?**
Parce que les données du jeu sont temporaires, le classement change plusieurs
fois par seconde et la latence doit rester sous la milliseconde. Redis donne
nativement le tri (Sorted Set), l'expiration automatique et le Pub/Sub. Avec
MySQL j'aurais dû écrire tout cela moi-même.

**2. Redis n'est-il pas juste un cache ?**
C'est son usage le plus connu, mais ici c'est la base principale. Avec la
persistance AOF activée, chaque écriture est journalisée sur disque, donc les
profils, les questions et le classement survivent à un redémarrage.

**3. Que se passe-t-il si Redis redémarre ?**
Le fichier AOF est rejoué au démarrage. Les données persistantes reviennent.
Les salons en cours peuvent être perdus, mais ce sont justement des données
jetables.

**4. Combien de structures Redis utilisez-vous ?**
Les cinq principales : String, Hash, Set, List et Sorted Set, plus le Pub/Sub,
les TTL et des scripts Lua.

**5. Pourquoi un Sorted Set pour le classement ?**
Parce qu'un Sorted Set est déjà trié par score. `ZINCRBY` met à jour un score
en une commande atomique et `ZREVRANGE` donne le classement sans aucun tri
côté application.

**6. Comment empêchez-vous qu'un joueur réponde deux fois ?**
Par un `SADD` dans l'ensemble `room:{code}:question:{i}:answered`. `SADD`
renvoie 0 si le joueur était déjà présent : la réponse est alors rejetée. Le
tout est dans un script Lua, donc indivisible.

**7. Et si deux joueurs rejoignent en même temps un salon presque plein ?**
Un script Lua vérifie `SCARD` et fait le `SADD` dans la même opération
atomique. Redis exécute les scripts un par un, donc le deuxième joueur voit le
salon plein et reçoit une erreur 409.

**8. Comment les questions sont-elles choisies ?**
Avec `SRANDMEMBER questions:{categorie}:{difficulte} n`. Avec un nombre
positif, Redis garantit des membres distincts : jamais deux fois la même
question. Les identifiants sont ensuite stockés dans une List avec `RPUSH`.

**9. Comment les joueurs voient-ils la même question au même moment ?**
L'ordre est figé dans la List `room:{code}:questions` au lancement de la
partie. Le serveur envoie la même question à tout le monde par Pub/Sub, avec la
même deadline.

**10. Comment gérez-vous le temps ?**
Le serveur calcule une deadline absolue et la stocke dans Redis. Il l'envoie
avec sa propre heure, chaque navigateur en déduit son décalage. Le navigateur
n'envoie jamais de temps, le serveur mesure lui-même.

**11. Un joueur peut-il tricher en modifiant le JavaScript ?**
Non. Le navigateur n'envoie que le numéro de la question et la lettre choisie.
Le score, le temps de réponse et la bonne réponse sont calculés côté serveur.
La bonne réponse n'est d'ailleurs jamais envoyée avant la fin de la question.

**12. Que se passe-t-il si un joueur recharge la page ?**
Le WebSocket se reconnecte et le serveur renvoie l'état complet relu depuis
Redis : question en cours, temps restant, classement, et si le joueur avait
déjà répondu. Le joueur reprend la partie.

**13. Et si l'hôte quitte le salon ?**
Le rôle d'hôte est transféré au joueur restant le plus ancien. Si le salon se
vide complètement, toutes ses clés temporaires sont supprimées.

**14. Comment nettoyez-vous les anciennes parties ?**
Avec `EXPIRE`. Un salon inactif expire après 30 minutes, les données d'une
partie terminée après une heure. Redis supprime les clés tout seul. Comme
Redis n'a pas de notion de groupe de clés, j'applique `EXPIRE` à chaque clé —
la liste est centralisée dans la fonction `temporary_room_keys`.

**15. Pourquoi `SCAN` et pas `KEYS` ?**
`KEYS *` parcourt toute la base d'un bloc et bloque le serveur. `SCAN` renvoie
les clés par petits paquets avec un curseur. Dans l'application je n'utilise ni
l'un ni l'autre : toutes mes clés sont construites à partir d'identifiants
connus.

**16. Quelle est la limite principale de Redis ici ?**
La mémoire : tout doit y tenir. Redis est aussi limité pour les requêtes
complexes, il n'y a pas de jointures. Pour une application comme une
facturation, une base relationnelle serait plus adaptée.

**17. Comment est organisé le nommage des clés ?**
Par niveaux séparés par deux-points, du général au particulier :
`room:{code}:question:{index}:answers`. Toutes les clés sont construites dans
une seule classe `Keys` (`app/redis_client.py`), ce qui évite les fautes de
frappe et documente le modèle.

**18. Qu'est-ce que le Pub/Sub apporte exactement ?**
Il découple la logique de jeu du transport. Le moteur publie un événement sans
savoir qui écoute ; la couche WebSocket s'abonne et retransmet. Comme Pub/Sub
ne conserve rien, l'état reste dans des clés Redis pour la reconnexion.

**19. Comment avez-vous testé l'application ?**
Avec 28 tests automatisés exécutés sur une vraie instance Redis. L'un d'eux
joue une partie complète à deux joueurs via WebSocket et vérifie la
synchronisation, le score à la rapidité, le malus, le timeout, le refus des
doublons, les résultats, l'historique et les TTL.

**20. Pourquoi un seul worker Uvicorn ?**
Parce que le moteur de jeu utilise des tâches asyncio locales au processus.
Avec plusieurs workers, il faudrait un verrou Redis pour décider quel
processus pilote la partie. Pour un projet local, un seul worker garde le code
simple et compréhensible.
