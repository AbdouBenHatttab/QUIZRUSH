# Commandes Redis utilisées dans QuizRush

Ce document explique chaque commande Redis importante du projet, avec un
exemple concret et l'endroit du code Python où elle est utilisée.

Deux catégories sont distinguées :

- **Commandes applicatives** : exécutées par le code de QuizRush.
- **Commandes d'inspection** : utilisées uniquement par nous, dans
  `redis-cli`, pour vérifier le contenu de la base pendant la démonstration.

Pour ouvrir une console Redis :

```powershell
docker exec -it quizrush-redis redis-cli
```

---

## 1. Commandes d'inspection (console uniquement)

### PING

Vérifie que le serveur répond.

```redis
127.0.0.1:6379> PING
PONG
```

Utilisée aussi par l'application dans `app/redis_client.py` (fonction `ping`),
appelée par la route `GET /health`.

### TYPE

Donne le type d'une clé. Pratique pour montrer que QuizRush utilise bien
plusieurs structures différentes.

```redis
> TYPE user:763feb181807
hash
> TYPE room:ABC123:players
set
> TYPE room:ABC123:questions
list
> TYPE leaderboard:global
zset
> TYPE room:ABC123:deadline
string
```

### SCAN

Parcourt les clés par petits paquets, sans bloquer le serveur (contrairement à
`KEYS *` qui lit tout d'un coup). À privilégier dès que la base est grosse.

```redis
> SCAN 0 MATCH room:* COUNT 50
1) "17"
2) 1) "room:ABC123"
   2) "room:ABC123:players"
   3) "room:ABC123:scores"
```

Le premier nombre retourné est le curseur à repasser à l'appel suivant.
`SCAN 0` recommence depuis le début.

---

## 2. Chaînes de caractères (String)

### SET / GET

Stocke une valeur simple. QuizRush s'en sert pour la date limite d'une
question et pour les sessions des joueurs.

```redis
> SET room:ABC123:deadline 1766400000.4 EX 45
OK
> GET room:ABC123:deadline
"1766400000.4"
```

Dans le code :

- `app/services/timer_service.py`, fonction `_play_question` :
  `await redis.set(Keys.room_deadline(code), str(deadline), ex=duration + 30)`
  — c'est la référence de temps unique pour tous les joueurs.
- `app/services/user_service.py`, fonction `create_user` :
  `await redis.set(Keys.session(token), player_id, ex=settings.session_ttl)`.

L'option `EX` fixe directement une durée de vie, ce qui évite d'oublier un
`EXPIRE` séparé.

---

## 3. Tables de hachage (Hash)

Un Hash est un objet : une clé contient plusieurs champs. C'est la structure
idéale pour un profil, une configuration de salon ou une question.

### HSET

```redis
> HSET user:abc123 username "Sarra" avatar "nova" games_played 0 total_score 0 victories 0
(integer) 5
```

Dans le code : `user_service.create_user`, `room_service.create_room`,
`seed.seed` (import des 315 questions).

### HGET / HGETALL

```redis
> HGET room:ABC123 status
"playing"
> HGETALL question:geographie-facile-06
 1) "text"
 2) "Quel pays a la forme d'une botte ?"
 3) "option_a"
 4) "La Croatie"
 ...
11) "correct_answer"
12) "c"
```

Dans le code :

- `room_service.get_room` lit toute la configuration du salon avec `HGETALL`.
- `quiz_service.get_question` lit une question complète.
- `timer_service` lit `current_question` avec `HGET`.

La bonne réponse ne quitte jamais le serveur avant la fin de la question :
`quiz_service.to_public` construit une version publique sans ce champ.

### HSETNX

Écrit un champ **seulement s'il n'existe pas**. Deux usages malins dans le
projet :

```redis
> HSETNX room:ABC123 created_at 1766400000
(integer) 1      <- la clé était libre, le code de salon est réservé
> HSETNX room:ABC123 created_at 1766400111
(integer) 0      <- déjà pris
```

- `room_service._generate_code` : réservation atomique du code à six
  caractères. Deux salons créés exactement au même instant ne peuvent pas
  obtenir le même code.
- `score_service.build_results` : garantit que les résultats d'une partie ne
  sont écrits qu'une seule fois, même si deux tâches terminent la partie.

### HINCRBY / HINCRBYFLOAT

Incrémente un champ numérique de façon atomique, sans lire-puis-écrire.

```redis
> HINCRBY user:abc123 games_played 1
(integer) 1
> HINCRBY user:abc123 total_score 415
(integer) 415
```

Dans le code : `user_service.record_game_result` (statistiques du joueur) et
`score_service.grade_question` (compteurs de bonnes/mauvaises réponses et temps
cumulé par joueur).

---

## 4. Ensembles (Set)

Un Set est une collection **sans doublon et sans ordre**. QuizRush l'utilise
pour les joueurs d'un salon, l'index des questions et les joueurs ayant déjà
répondu.

### SADD

```redis
> SADD room:ABC123:players "abc123"
(integer) 1      <- ajouté
> SADD room:ABC123:players "abc123"
(integer) 0      <- était déjà là
```

Cette valeur de retour est la clé de la protection anti-double-réponse :
dans le script Lua de `score_service.SUBMIT_SCRIPT`, si `SADD` renvoie 0, la
réponse est refusée immédiatement.

### SREM

Retire un membre. Utilisée dans `room_service.leave_room` quand un joueur
quitte le salon ou est exclu par l'hôte.

### SMEMBERS

Liste tous les membres.

```redis
> SMEMBERS room:ABC123:players
1) "abc123"
2) "def456"
```

Dans le code : `room_service.get_player_ids`.

### SCARD

Compte les membres sans les charger — beaucoup plus efficace que `SMEMBERS`
suivi d'un `len()`.

```redis
> SCARD room:ABC123:players
(integer) 2
```

Dans le code : `room_service.player_count` (contrôle de capacité) et
`score_service.answered_count` (savoir si tout le monde a répondu).

### SISMEMBER

Test d'appartenance en temps constant.

```redis
> SISMEMBER room:ABC123:players "abc123"
(integer) 1
```

Dans le code : `room_service.is_in_room`, utilisé à l'ouverture du WebSocket
pour vérifier qu'un joueur a bien le droit d'écouter le salon.

### SRANDMEMBER

Tire au hasard des membres distincts. C'est ainsi que QuizRush choisit les
questions d'une partie sans jamais tirer deux fois la même.

```redis
> SCARD questions:geographie:facile
(integer) 15
> SRANDMEMBER questions:geographie:facile 5
1) "geographie-facile-06"
2) "geographie-facile-11"
3) "geographie-facile-02"
4) "geographie-facile-14"
5) "geographie-facile-09"
```

Dans le code : `quiz_service.pick_question_ids`.

---

## 5. Listes (List)

Une List garde l'**ordre d'insertion**. Deux usages dans le projet.

### RPUSH

Ajoute à la fin. L'ordre des questions d'une partie est figé une fois pour
toutes : tous les joueurs liront exactement la même liste.

```redis
> RPUSH room:ABC123:questions "geographie-facile-06" "geographie-facile-11"
(integer) 2
```

Dans le code : `room_service.prepare_questions`.

### LINDEX

Lit directement le n-ième élément.

```redis
> LINDEX room:ABC123:questions 0
"geographie-facile-06"
```

Dans le code : `room_service.get_question_id`, appelée à chaque nouvelle
question par le moteur de jeu.

### LRANGE

Lit une tranche. `0 -1` signifie « du premier au dernier ».

```redis
> LRANGE room:ABC123:questions 0 -1
1) "geographie-facile-06"
2) "geographie-facile-11"
> LRANGE user:abc123:history 0 4      # les 5 dernières parties
```

Dans le code : `room_service.get_question_ids` et `score_service.get_history`.

### LPUSH / LTRIM

`LPUSH` ajoute **au début**, donc la partie la plus récente est toujours en
tête. `LTRIM` coupe la liste pour ne garder que les 50 dernières.

```redis
> LPUSH user:abc123:history '{"game_id":"...","score":415}'
(integer) 51
> LTRIM user:abc123:history 0 49
OK
```

Dans le code : `user_service.record_game_result`. Sans `LTRIM`, l'historique
grossirait indéfiniment.

---

## 6. Ensembles triés (Sorted Set)

C'est la structure la plus utile du projet : chaque membre a un score, et
Redis maintient le tri en permanence. Un classement n'a donc jamais besoin
d'être recalculé.

### ZADD

```redis
> ZADD room:ABC123:scores 0 "abc123" 0 "def456"
(integer) 2
```

Dans le code : `room_service.create_room` et `join_room` initialisent chaque
joueur à 0 point. L'option `NX` évite d'écraser un score existant.

### ZINCRBY

Ajoute des points de façon atomique. C'est **la** commande du jeu : elle est
appelée après chaque réponse.

```redis
> ZINCRBY room:ABC123:scores 187 "abc123"
"187"
> ZINCRBY room:ABC123:scores -25 "def456"
"-25"
> ZINCRBY leaderboard:global 415 "abc123"
"415"
```

Dans le code : `score_service.grade_question` (classement du salon) et
`user_service.record_game_result` (classement global).

### ZREVRANGE

Lit le classement du meilleur au moins bon. `WITHSCORES` renvoie aussi les
points.

```redis
> ZREVRANGE room:ABC123:scores 0 -1 WITHSCORES
1) "abc123"
2) "187"
3) "def456"
4) "-25"

> ZREVRANGE leaderboard:global 0 9 WITHSCORES   # top 10 global
```

Dans le code : `score_service.room_leaderboard` et
`score_service.global_leaderboard`.

### ZRANK / ZREVRANK

Position d'un joueur, sans lire tout le classement. `ZRANK` compte du plus
petit score au plus grand, `ZREVRANK` fait l'inverse — c'est celui dont on a
besoin pour un classement de jeu.

```redis
> ZREVRANK room:ABC123:scores "abc123"
(integer) 0        <- premier (les rangs commencent à 0)
> ZRANK room:ABC123:scores "abc123"
(integer) 1        <- dernier dans l'autre sens
```

Dans le code : `score_service.global_rank` ajoute 1 au résultat pour afficher
un rang qui commence à 1.

### ZSCORE

Score d'un seul joueur.

```redis
> ZSCORE room:ABC123:scores "abc123"
"187"
```

Commande d'inspection : elle permet de vérifier en console le score d'un
joueur précis sans lire tout le classement.

---

## 7. Durée de vie des clés

### EXPIRE

Programme la suppression automatique d'une clé. C'est ce qui évite d'écrire un
script de nettoyage.

```redis
> EXPIRE room:ABC123 1800        # le salon disparaît après 30 minutes
(integer) 1
```

Dans le code :

- `room_service.touch_room` repousse le délai à chaque activité : un salon
  utilisé ne disparaît jamais en pleine partie.
- `room_service.expire_game_data` pose un délai d'une heure sur toutes les
  clés d'une partie terminée.

Important : Redis n'a pas de notion de « groupe de clés ». `EXPIRE` doit être
appelée sur **chaque** clé. La fonction `temporary_room_keys`
(`app/redis_client.py`) centralise cette liste.

### TTL

Temps restant avant suppression, en secondes.

```redis
> TTL room:ABC123
(integer) 1764
> TTL user:abc123
(integer) -1       <- clé permanente, pas de délai
> TTL room:XXXXXX
(integer) -2       <- la clé n'existe plus
```

Commande d'inspection très utile en démonstration : elle montre d'un coup
d'œil ce qui est temporaire (salons, parties) et ce qui est permanent
(profils, questions, classement global).

---

## 8. Messagerie temps réel (Pub/Sub)

### PUBLISH

Envoie un message sur un canal. Tous les abonnés le reçoivent.

```redis
> PUBLISH room:ABC123:events '{"event":"player_joined","data":{}}'
(integer) 1       <- nombre d'abonnés ayant reçu le message
```

Dans le code : `websocket_manager.WebSocketManager.broadcast`. Chaque
événement de jeu (arrivée d'un joueur, début de question, fin de question,
fin de partie) passe par là.

### SUBSCRIBE / PSUBSCRIBE

`SUBSCRIBE` écoute un canal précis, `PSUBSCRIBE` écoute un motif.

```redis
> SUBSCRIBE room:ABC123:events
> PSUBSCRIBE room:*:events
```

Dans le code : `WebSocketManager._listen` fait un `PSUBSCRIBE room:*:events`
au démarrage de l'application, puis retransmet chaque message aux WebSockets
du salon concerné.

Attention : Pub/Sub ne garde rien en mémoire. Un client déconnecté au moment
de l'envoi perd le message. C'est pourquoi QuizRush garde **l'état du jeu dans
des clés Redis normales** : à la reconnexion, `timer_service.recover_state`
relit tout (question en cours, date limite, classement) et le joueur reprend
la partie.

Pendant la démonstration, ouvrir `PSUBSCRIBE room:*:events` dans un terminal
permet de voir défiler les événements en direct pendant que la partie se joue.

---

## 9. Opérations atomiques (scripts Lua)

Redis exécute un script Lua d'un seul bloc : aucune autre commande ne peut
s'intercaler. C'est ce qui protège QuizRush contre les situations de course.

### Rejoindre un salon — `room_service.JOIN_SCRIPT`

Vérifie l'existence du salon, son statut et sa capacité, puis ajoute le
joueur. Sans script, deux joueurs pourraient lire « 3 joueurs sur 4 » en même
temps et entrer tous les deux dans un salon de 4 places déjà plein.

### Lancer la partie — `room_service.START_SCRIPT`

Vérifie que l'appelant est l'hôte, que la partie n'a pas déjà démarré et
qu'il y a au moins deux joueurs, puis passe le statut de `waiting` à
`starting`. Un double clic sur « Lancer la partie » ne peut pas démarrer deux
parties.

### Enregistrer une réponse — `score_service.SUBMIT_SCRIPT`

Vérifie l'index de la question, la date limite, puis fait un `SADD` dans
l'ensemble des répondants. Si `SADD` renvoie 0, le joueur avait déjà répondu
et la réponse est rejetée.

Exemple d'exécution manuelle d'un script simple :

```redis
> EVAL "return redis.call('SCARD', KEYS[1])" 1 room:ABC123:players
(integer) 2
```

---

## 10. Démonstration rapide en console

Séquence à montrer pendant la soutenance, pendant qu'une partie est en cours :

```redis
PING
SCAN 0 MATCH room:* COUNT 50
TYPE room:ABC123
HGETALL room:ABC123
SMEMBERS room:ABC123:players
SCARD room:ABC123:players
LRANGE room:ABC123:questions 0 -1
GET room:ABC123:deadline
TTL room:ABC123:deadline
ZREVRANGE room:ABC123:scores 0 -1 WITHSCORES
ZREVRANK room:ABC123:scores abc123
SMEMBERS room:ABC123:question:0:answered
HGETALL room:ABC123:question:0:answers
ZREVRANGE leaderboard:global 0 9 WITHSCORES
LRANGE user:abc123:history 0 2
TTL user:abc123
```

Les deux dernières lignes montrent bien la différence entre données
temporaires (TTL positif) et données permanentes (TTL à -1).
