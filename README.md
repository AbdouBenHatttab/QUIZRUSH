# QuizRush

Quiz multijoueur en temps réel, construit **uniquement avec Redis** comme base de données.

Projet NoSQL — ISET Bizerte, TP 10, Partie 2 (base de données clé-valeur).

---

## 1. Présentation du projet

QuizRush est un jeu de quiz en ligne. Un joueur crée un salon, partage un code
de six caractères, et plusieurs joueurs répondent **en même temps** aux mêmes
questions. Plus on répond vite, plus on marque de points.

Le but du projet est de montrer un usage concret et justifié de Redis :
aucune base relationnelle n'est utilisée, tout passe par les structures de
données Redis (String, Hash, Set, List, Sorted Set) et par Pub/Sub.

## 2. Fonctionnalités

- Création d'un profil joueur sans inscription ni mot de passe.
- Création d'un salon paramétrable (catégorie, difficulté, nombre de questions,
  temps par question, nombre maximum de joueurs).
- Salon d'attente temps réel : arrivées, départs, exclusion par l'hôte.
- Compte à rebours synchronisé 3 - 2 - 1 - GO.
- Partie synchronisée : tous les joueurs voient la même question au même moment.
- Chronomètre et score calculés par le serveur (jamais par le navigateur).
- Classement du salon mis à jour après chaque question.
- Écran de résultats avec podium 3D, statistiques et précision.
- Classement global cumulé et historique des 50 dernières parties par joueur.
- Réglages : son, animations, qualité 3D.

## 3. Technologies utilisées

| Partie       | Technologies |
|--------------|--------------|
| Frontend     | React 18, Vite, Tailwind CSS, React Router, Axios, Framer Motion, Three.js (React Three Fiber), Lucide |
| Backend      | Python 3.12, FastAPI, Uvicorn, Pydantic, redis-py (asyncio), WebSocket |
| Base         | Redis 7 (persistance AOF) |
| Exécution    | Docker, Docker Compose |

## 4. Architecture

```
Navigateur (React)
   |  HTTP  /api/...        -> proxy Vite -> FastAPI
   |  WebSocket /ws/{code}  -> proxy Vite -> FastAPI
                                   |
                                   | redis-py (asyncio)
                                   v
                                 Redis
```

- Le **backend** est la seule autorité : il choisit les questions, fixe la date
  limite de chaque question et calcule les points.
- Les **WebSockets** ne servent qu'au transport. L'état réel du jeu est stocké
  dans Redis, donc un joueur qui recharge sa page retrouve la partie en cours.
- Les messages temps réel passent par un canal **Redis Pub/Sub**
  (`room:{code}:events`), ce qui découple la logique de jeu des connexions.

## 5. Structure des dossiers

```
QuizRush/
├── backend/
│   ├── app/
│   │   ├── main.py              Application FastAPI
│   │   ├── config.py            Variables d'environnement
│   │   ├── redis_client.py      Connexion + convention de nommage des clés
│   │   ├── seed.py              Import des questions dans Redis
│   │   ├── routes/              users, rooms, questions, scores, websocket
│   │   ├── services/            logique métier (salon, quiz, score, moteur de jeu)
│   │   ├── schemas/             modèles Pydantic
│   │   └── data/questions.json  315 questions en français
│   ├── tests/                   tests automatisés (pytest)
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/               Home, CreateRoom, Lobby, Game, Results, ...
│   │   ├── components/          composants réutilisables (+ scènes 3D)
│   │   ├── context/             joueur, salon, réglages, notifications
│   │   ├── hooks/               son, chronomètre serveur
│   │   └── services/            api.js, websocket.js
│   ├── package.json
│   ├── vite.config.js
│   └── Dockerfile
├── docs/
│   ├── rapport.md               rapport universitaire (3 pages)
│   ├── redis_commands.md        commandes Redis expliquées
│   └── presentation.md          support oral + questions/réponses
├── docker-compose.yml
├── .env.example
└── README.md
```

## 6. Installation sous Windows

Prérequis : **Docker Desktop** installé et démarré.

```powershell
cd C:\Users\abdou\Downloads\QuizRush
Copy-Item .env.example .env
```

Le fichier `.env` n'a pas besoin d'être modifié pour un usage local.

## 7. Démarrage avec Docker Compose

```powershell
cd C:\Users\abdou\Downloads\QuizRush
docker compose up --build
```

Au premier démarrage, le backend importe automatiquement les 315 questions
dans Redis (script `app/seed.py`). Les démarrages suivants détectent que les
données sont déjà présentes et ne réimportent rien.

Pour lancer en arrière-plan :

```powershell
docker compose up --build -d
docker compose logs -f backend
```

## 8. Adresses locales

| Service               | Adresse |
|-----------------------|---------|
| Interface du jeu      | http://localhost:5173 |
| API REST              | http://localhost:8000 |
| Documentation Swagger | http://localhost:8000/docs |
| Redis                 | 127.0.0.1:6379 |

## 9. Fonctionnement du jeu

1. Sur l'accueil, saisissez un pseudo et choisissez un avatar.
2. Cliquez sur **Créer une partie**, réglez la catégorie, la difficulté et les
   paramètres, puis sur **Créer le salon**.
3. Partagez le code à six caractères affiché dans le salon.
4. Les autres joueurs ouvrent http://localhost:5173, saisissent leur pseudo,
   entrent le code et cliquent sur **Rejoindre**.
5. Quand au moins deux joueurs sont présents, l'hôte lance la partie.
6. Répondez avec la souris ou au clavier (`A` `B` `C` `D` ou `1` `2` `3` `4`).
7. À la fin, le podium et le classement complet s'affichent. L'hôte peut
   relancer une partie avec de nouvelles questions.

Chaque onglet du navigateur est un joueur indépendant : la session est stockée
dans le `sessionStorage`. Pour une démonstration à deux joueurs sur un seul PC,
ouvrez deux fenêtres (dont une en navigation privée, ou simplement deux onglets).

## 10. Arrêt des conteneurs

```powershell
docker compose down          # arrête et supprime les conteneurs
docker compose down -v       # supprime aussi le volume Redis (efface les données)
```

## 11. Résolution des erreurs courantes

| Problème | Cause probable | Solution |
|----------|----------------|----------|
| `port is already allocated` sur 6379 | Un Redis tourne déjà sur la machine | `docker ps` puis arrêter l'autre conteneur, ou changer le port dans `docker-compose.yml` |
| Page blanche sur http://localhost:5173 | Le frontend n'a pas fini de démarrer | `docker compose logs -f frontend` et attendre la ligne `ready in ...` |
| « Serveur injoignable » dans l'interface | Le backend n'est pas démarré | `docker compose ps` puis `docker compose logs backend` |
| Le classement est vide | Aucune partie terminée | Jouer une partie complète jusqu'aux résultats |
| « Pas assez de questions disponibles » | Catégorie et difficulté trop restrictives | Choisir 5 ou 10 questions, ou « Toutes les catégories » |
| La partie ne démarre pas | Moins de deux joueurs, ou vous n'êtes pas l'hôte | Attendre un deuxième joueur ; seul l'hôte peut lancer |

### Vérifier Redis en direct

```powershell
docker exec -it quizrush-redis redis-cli
```

```redis
PING
KEYS room:*
HGETALL room:ABC123
ZREVRANGE leaderboard:global 0 9 WITHSCORES
```

## 12. Tests automatisés

```powershell
cd C:\Users\abdou\Downloads\QuizRush\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest
```

Les tests utilisent la base Redis numéro 1 (séparée de la base de jeu) et
jouent une vraie partie à deux joueurs via WebSocket.
