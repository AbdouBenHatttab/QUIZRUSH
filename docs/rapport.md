<h1 style="color:#C00000">QuizRush — un quiz multijoueur temps réel avec Redis</h1>

<p><em>Atelier NoSQL — TP 10, Partie 2 : implémenter une base de données clé-valeur<br>
Institut supérieur des études technologiques de Bizerte</em></p>

<h2 style="color:#1F4E79">1. Introduction</h2>

Redis est une base de données NoSQL de la famille clé-valeur. Elle garde ses
données en mémoire, ce qui la rend très rapide, et elle propose directement des
structures utiles : chaînes, tables de hachage, ensembles, listes et ensembles
triés. Pour ce TP, nous devions choisir une application réelle dans laquelle
Redis apporte un vrai avantage, puis la réaliser.

Nous avons développé **QuizRush**, un jeu de quiz multijoueur en temps réel.
Plusieurs joueurs rejoignent un salon avec un code, répondent aux mêmes
questions en même temps, et marquent d'autant plus de points qu'ils répondent
vite. Toutes les données de l'application sont stockées dans Redis : il n'y a
aucune base relationnelle dans le projet.

<h2 style="color:#1F4E79">2. Problématique</h2>

Un quiz multijoueur pose trois difficultés techniques.

D'abord, **la vitesse**. Quand dix joueurs répondent en même temps, le serveur
doit enregistrer chaque réponse, recalculer les scores et renvoyer le classement
en quelques millisecondes. Si la base est lente, le jeu devient injouable.

Ensuite, **la concurrence**. Deux joueurs peuvent cliquer exactement au même
moment pour rejoindre la dernière place d'un salon, ou un joueur peut essayer
d'envoyer deux réponses à la même question. Il faut empêcher ces situations de
façon fiable.

Enfin, **la nature des données**. Un salon de jeu ne vit que quelques minutes.
Garder ces données pour toujours n'a aucun intérêt, et les supprimer à la main
est une source de bugs.

<h2 style="color:#1F4E79">3. Présentation de QuizRush</h2>

L'application se compose de sept écrans : accueil, création de partie, salon
d'attente, quiz en direct, résultats, classement global et historique.

Le déroulement d'une partie est le suivant :

1. Un joueur saisit un pseudo, choisit un avatar et crée un salon en réglant la
   catégorie, la difficulté, le nombre de questions, le temps par question et le
   nombre maximum de joueurs.
2. Le serveur génère un code unique de six caractères.
3. Les autres joueurs entrent ce code pour rejoindre le salon.
4. L'hôte lance la partie. Un compte à rebours synchronisé démarre.
5. Pour chaque question, le serveur fixe une date limite, l'envoie à tous les
   joueurs, attend les réponses, puis révèle la bonne réponse et les points.
6. À la fin, le podium et les statistiques s'affichent, et les résultats sont
   enregistrés dans l'historique et le classement global.

Le barème récompense la rapidité : une bonne réponse vaut 100 points plus un
bonus allant jusqu'à 100 points selon le temps restant, une mauvaise réponse
coûte 25 points et une absence de réponse rapporte 0.

<h2 style="color:#1F4E79">4. Choix des technologies</h2>

| Partie | Technologie | Raison du choix |
|---|---|---|
| Interface | React + Vite + Tailwind CSS | Interface réactive, mise à jour instantanée de l'affichage à chaque événement |
| Serveur | Python + FastAPI | Support natif de l'asynchrone et des WebSockets, documentation Swagger automatique |
| Temps réel | WebSocket + Redis Pub/Sub | Communication bidirectionnelle sans que le navigateur ait à interroger le serveur |
| Base de données | Redis 7 | Voir la section suivante |
| Exécution | Docker Compose | Trois conteneurs lancés avec une seule commande |

<h2 style="color:#1F4E79">5. Pourquoi Redis ?</h2>

Redis répond directement aux trois difficultés citées plus haut.

**La rapidité.** Les données sont en mémoire. Une lecture ou une écriture prend
moins d'une milliseconde. Après chaque réponse, nous mettons à jour le classement
du salon avec une seule commande `ZINCRBY`, et nous lisons le classement trié
avec `ZREVRANGE` sans avoir à trier quoi que ce soit nous-mêmes.

**Les structures adaptées.** Un classement est exactement un ensemble trié par
score : c'est la définition du Sorted Set de Redis. La liste des joueurs d'un
salon est un ensemble sans doublon : c'est un Set. L'ordre des questions d'une
partie est une liste ordonnée : c'est une List. Nous n'avons pas eu à
« traduire » notre modèle, les structures existaient déjà.

**L'expiration automatique.** La commande `EXPIRE` permet de dire à Redis de
supprimer une clé après un délai. Un salon inactif disparaît tout seul au bout
de 30 minutes, et les données d'une partie terminée au bout d'une heure. Aucun
nettoyage manuel n'est nécessaire.

**Les opérations atomiques.** Redis exécute les commandes une par une. Nous
utilisons de petits scripts Lua pour vérifier et modifier l'état en une seule
opération indivisible : contrôler la capacité d'un salon avant d'y ajouter un
joueur, ou refuser une deuxième réponse d'un même joueur. La commande `SADD`
renvoie 0 si le joueur était déjà présent dans l'ensemble des répondants, ce qui
suffit à bloquer les doublons.

**Le Pub/Sub intégré.** Redis sait diffuser des messages sur un canal. Nous
publions les événements de jeu sur `room:{code}:events`, et le serveur FastAPI
les retransmet aux WebSockets connectés. Nous n'avons pas eu besoin d'ajouter un
outil de messagerie séparé.

<h2 style="color:#1F4E79">6. Comparaison avec une base relationnelle</h2>

| Critère | Base relationnelle (MySQL) | Redis |
|---|---|---|
| Stockage | Sur disque | En mémoire, avec sauvegarde AOF sur disque |
| Temps de réponse typique | quelques millisecondes | moins d'une milliseconde |
| Classement | `SELECT ... ORDER BY score DESC` à recalculer, index à maintenir | Sorted Set toujours trié, `ZREVRANGE` direct |
| Mise à jour d'un score | `UPDATE` puis relecture | `ZINCRBY` en une commande atomique |
| Données temporaires | Table + colonne de date + tâche de nettoyage | `EXPIRE` géré par la base |
| Temps réel | Pas de diffusion de messages intégrée | Pub/Sub intégré |
| Schéma | Fixe, migrations nécessaires | Souple, adapté à des parties de formats variés |
| Transactions complexes | Point fort (ACID, jointures) | Limité, pas de jointures |

Une base relationnelle reste meilleure pour des données durables et fortement
liées entre elles, par exemple une facturation. Mais pour un jeu où l'essentiel
des données vit quelques minutes, où le classement change plusieurs fois par
seconde et où la latence est critique, Redis est plus adapté. Nous aurions pu
faire le même jeu avec MySQL, mais il aurait fallu écrire nous-mêmes le tri du
classement, le nettoyage des parties terminées et un système de diffusion de
messages, pour un résultat plus lent et plus compliqué.

<h2 style="color:#1F4E79">7. Structures Redis utilisées</h2>

Les cinq structures principales de Redis sont utilisées, chacune pour ce qu'elle
sait faire de mieux.

| Structure | Clé | Contenu | Commandes |
|---|---|---|---|
| Hash | `user:{id}` | Profil : pseudo, avatar, parties jouées, score total, victoires | `HSET`, `HGETALL`, `HINCRBY` |
| Hash | `room:{code}` | Configuration du salon et statut de la partie | `HSET`, `HGETALL`, `HSETNX` |
| Hash | `question:{id}` | Énoncé, quatre options, bonne réponse, catégorie, difficulté | `HSET`, `HGETALL` |
| Hash | `room:{code}:question:{i}:answers` | Réponse et horodatage de chaque joueur | `HSET`, `HGETALL` |
| Hash | `game:{id}:results` | Résultats figés d'une partie terminée | `HSETNX`, `HGET` |
| Set | `room:{code}:players` | Joueurs présents dans le salon | `SADD`, `SREM`, `SMEMBERS`, `SCARD`, `SISMEMBER` |
| Set | `questions:{cat}:{diff}` | Index des questions par catégorie et difficulté | `SADD`, `SRANDMEMBER`, `SCARD` |
| Set | `room:{code}:question:{i}:answered` | Joueurs ayant déjà répondu (anti-doublon) | `SADD`, `SCARD` |
| List | `room:{code}:questions` | Ordre des questions de la partie | `RPUSH`, `LINDEX`, `LRANGE` |
| List | `user:{id}:history` | 50 dernières parties du joueur | `LPUSH`, `LTRIM`, `LRANGE` |
| Sorted Set | `room:{code}:scores` | Classement en direct du salon | `ZADD`, `ZINCRBY`, `ZREVRANGE`, `ZREVRANK` |
| Sorted Set | `leaderboard:global` | Classement global cumulé | `ZADD`, `ZINCRBY`, `ZREVRANGE` |
| String | `room:{code}:deadline` | Date limite de la question en cours | `SET`, `GET`, `EXPIRE` |
| String | `session:{token}` | Session du joueur | `SET`, `GET`, `EXPIRE` |
| Pub/Sub | `room:{code}:events` | Événements temps réel du salon | `PUBLISH`, `PSUBSCRIBE` |

La base contient 315 questions réelles en français : 7 catégories × 3 niveaux de
difficulté × 15 questions. Elles sont importées une seule fois au démarrage par
le script `seed.py`, qui vérifie qu'il n'y a ni doublon ni question mal formée.

<h2 style="color:#1F4E79">8. Fonctionnement de l'application</h2>

Le point le plus important est que **le serveur est la seule autorité**. Le
navigateur n'envoie que le numéro de la question et la lettre choisie. Il
n'envoie jamais son score ni son temps de réponse.

Pour chaque question, le serveur calcule une date limite (`deadline`) et la
stocke dans Redis. Il l'envoie aux joueurs avec sa propre heure, ce qui permet à
chaque navigateur d'ajuster son chronomètre et d'afficher le même temps restant.
Quand une réponse arrive, un script Lua vérifie en une seule opération que la
question en cours est bien la bonne, que la date limite n'est pas dépassée et
que le joueur n'a pas déjà répondu. Le temps de réponse réel est mesuré côté
serveur à partir de la date limite, puis les points sont calculés avec la
formule :

```
score = 100 + arrondi(100 × temps_restant / temps_total)
```

Les points sont ajoutés au classement du salon avec `ZINCRBY`, puis le classement
trié est diffusé à tous les joueurs via Pub/Sub. À la fin de la partie, les
résultats sont enregistrés une seule fois grâce à `HSETNX`, les profils sont mis
à jour avec `HINCRBY`, l'historique avec `LPUSH` puis `LTRIM`, et le classement
global avec `ZINCRBY`. Enfin, toutes les clés temporaires du salon reçoivent un
`EXPIRE`.

Comme l'état complet est dans Redis et non dans la mémoire du serveur, un joueur
qui recharge sa page récupère immédiatement la question en cours, le temps
restant et le classement.

<h2 style="color:#1F4E79">9. Conclusion</h2>

QuizRush montre que Redis n'est pas seulement un cache. Utilisé comme base
principale, il couvre tous les besoins d'un jeu temps réel : stockage des
profils et des questions, gestion des salons, classements triés en permanence,
expiration automatique des données temporaires, opérations atomiques contre la
concurrence et diffusion de messages.

Le choix de Redis a simplifié le code : le classement n'a pas besoin d'être
trié par l'application, le nettoyage des parties terminées est géré par la base,
et la protection contre les doubles réponses tient en quelques lignes de Lua.
Une base relationnelle aurait demandé bien plus de travail pour un résultat
moins rapide.

La limite principale est la mémoire : toutes les données doivent y tenir. Pour
une application de cette taille, ce n'est pas un problème, et la persistance AOF
garantit que les profils, les questions et les classements survivent à un
redémarrage.
