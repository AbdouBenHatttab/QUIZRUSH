"""Connexion Redis centralisee + conventions de nommage des cles.

Toutes les cles de l'application sont construites ici, ce qui evite
les fautes de frappe et documente clairement le modele de donnees.
"""

import redis.asyncio as redis

from .config import settings

# Pool de connexions partage par toute l'application.
# decode_responses=True -> on recoit des str au lieu de bytes.
_pool = redis.ConnectionPool(
    host=settings.redis_host,
    port=settings.redis_port,
    db=settings.redis_db,
    password=settings.redis_password,
    decode_responses=True,
    max_connections=50,
)

_client: redis.Redis = redis.Redis(connection_pool=_pool)


def get_redis() -> redis.Redis:
    """Retourne le client Redis partage."""
    return _client


async def ping() -> bool:
    """Verifie que Redis repond (utilise par /health)."""
    return await _client.ping()


async def close_redis() -> None:
    await _client.aclose()


# --------------------------------------------------------------------------
# Conventions de nommage des cles Redis
# --------------------------------------------------------------------------
class Keys:
    """Fabrique de cles Redis. Un seul endroit a lire pour comprendre le schema."""

    # Joueurs (persistant)
    @staticmethod
    def user(player_id: str) -> str:
        return f"user:{player_id}"                      # HASH

    @staticmethod
    def user_history(player_id: str) -> str:
        return f"user:{player_id}:history"              # LIST

    @staticmethod
    def session(token: str) -> str:
        return f"session:{token}"                       # STRING

    # Questions (persistant)
    @staticmethod
    def question(question_id: str) -> str:
        return f"question:{question_id}"                # HASH

    @staticmethod
    def question_index(category: str, difficulty: str) -> str:
        return f"questions:{category}:{difficulty}"     # SET

    @staticmethod
    def seed_version() -> str:
        return "questions:seed:version"                 # STRING

    # Salons (temporaire, avec TTL)
    @staticmethod
    def room(code: str) -> str:
        return f"room:{code}"                           # HASH

    @staticmethod
    def room_players(code: str) -> str:
        return f"room:{code}:players"                   # SET

    @staticmethod
    def room_questions(code: str) -> str:
        return f"room:{code}:questions"                 # LIST

    @staticmethod
    def room_scores(code: str) -> str:
        return f"room:{code}:scores"                    # SORTED SET

    @staticmethod
    def room_deadline(code: str) -> str:
        return f"room:{code}:deadline"                  # STRING

    @staticmethod
    def room_started_at(code: str) -> str:
        return f"room:{code}:started_at"                # STRING

    @staticmethod
    def room_lock(code: str) -> str:
        return f"room:{code}:lock"                      # STRING (verrou)

    @staticmethod
    def answered(code: str, index: int) -> str:
        return f"room:{code}:question:{index}:answered"  # SET

    @staticmethod
    def answers(code: str, index: int) -> str:
        return f"room:{code}:question:{index}:answers"   # HASH

    @staticmethod
    def room_stats(code: str, player_id: str) -> str:
        return f"room:{code}:stats:{player_id}"          # HASH

    @staticmethod
    def room_events(code: str) -> str:
        return f"room:{code}:events"                     # Canal PUB/SUB

    # Resultats et classement (persistant)
    @staticmethod
    def game_results(game_id: str) -> str:
        return f"game:{game_id}:results"                 # HASH

    @staticmethod
    def global_leaderboard() -> str:
        return "leaderboard:global"                      # SORTED SET


def temporary_room_keys(code: str, question_count: int, player_ids: list[str]) -> list[str]:
    """Liste toutes les cles temporaires liees a un salon (pour EXPIRE / DEL)."""
    keys = [
        Keys.room(code),
        Keys.room_players(code),
        Keys.room_questions(code),
        Keys.room_scores(code),
        Keys.room_deadline(code),
        Keys.room_started_at(code),
    ]
    for index in range(question_count):
        keys.append(Keys.answered(code, index))
        keys.append(Keys.answers(code, index))
    for player_id in player_ids:
        keys.append(Keys.room_stats(code, player_id))
    return keys
