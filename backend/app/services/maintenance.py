"""Mise en conformite des cles au demarrage.

Une base Redis creee par une version precedente peut contenir des cles
sans expiration, ou l'ancien classement global. On les remet en ordre au
demarrage, sans jamais utiliser FLUSHALL ni toucher a d'autres donnees :
on parcourt uniquement les motifs de cles de QuizRush, avec SCAN.
"""

from ..config import settings
from ..redis_client import get_redis

# Cle de l'ancien classement global, supprimee definitivement
OBSOLETE_KEYS = ["leaderboard:global"]

# Motifs des cles temporaires qui doivent toutes expirer
TEMPORARY_PATTERNS = [
    "user:*",
    "session:*",
    "room:*",
    "game:*",
]


async def normalize() -> dict:
    """Supprime les cles obsoletes et borne les TTL a SESSION_TTL."""
    redis = get_redis()

    removed = await redis.delete(*OBSOLETE_KEYS)

    fixed = 0
    for pattern in TEMPORARY_PATTERNS:
        async for key in redis.scan_iter(match=pattern, count=200):
            ttl = await redis.ttl(key)
            # -1 : aucune expiration. Sinon TTL herite d'une ancienne version.
            if ttl == -1 or ttl > settings.session_ttl:
                await redis.expire(key, settings.session_ttl)
                fixed += 1

    return {"obsolete_supprimees": removed, "ttl_corriges": fixed}
