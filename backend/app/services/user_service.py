"""Gestion des profils joueurs (Redis HASH) et des sessions (Redis STRING).

QuizRush est une application de session : un profil est temporaire et
disparait apres une heure sans activite. Aucune statistique permanente
n'est conservee, seul l'historique des parties de la session en cours.
"""

import secrets
import time
import uuid

from ..config import settings
from ..redis_client import Keys, get_redis
from ..schemas import UserPublic

AVATARS = ["bolt", "core", "prism", "orbit", "nova", "pulse", "vortex", "cipher"]


def _to_public(player_id: str, data: dict) -> UserPublic:
    """Convertit un HASH Redis (que des chaines) en modele typé."""
    return UserPublic(
        id=player_id,
        username=data.get("username", "Joueur"),
        avatar=data.get("avatar", "bolt"),
        created_at=float(data.get("created_at", 0)),
    )


async def create_user(username: str, avatar: str) -> tuple[UserPublic, str]:
    """Cree un profil joueur temporaire et son jeton de session."""
    redis = get_redis()
    player_id = uuid.uuid4().hex[:12]
    if avatar not in AVATARS:
        avatar = AVATARS[0]

    profile = {
        "username": username.strip(),
        "avatar": avatar,
        "created_at": str(time.time()),
    }
    # HSET ecrit tous les champs du profil en une seule commande
    await redis.hset(Keys.user(player_id), mapping=profile)
    await redis.expire(Keys.user(player_id), settings.session_ttl)

    token = secrets.token_urlsafe(24)
    await redis.set(Keys.session(token), player_id, ex=settings.session_ttl)

    return _to_public(player_id, profile), token


async def touch_user(player_id: str, token: str | None = None) -> None:
    """Repousse l'expiration des cles d'un joueur reellement actif.

    Appelee a chaque requete authentifiee : tant que le joueur joue,
    son profil et son historique ne peuvent pas disparaitre.
    """
    redis = get_redis()
    pipe = redis.pipeline()
    pipe.expire(Keys.user(player_id), settings.session_ttl)
    pipe.expire(Keys.user_history(player_id), settings.session_ttl)
    if token:
        pipe.expire(Keys.session(token), settings.session_ttl)
    await pipe.execute()


async def get_user(player_id: str) -> UserPublic | None:
    """Lit un profil complet avec HGETALL."""
    data = await get_redis().hgetall(Keys.user(player_id))
    if not data:
        return None
    return _to_public(player_id, data)


async def get_users(player_ids: list[str]) -> dict[str, UserPublic]:
    """Lit plusieurs profils en une seule aller-retour reseau (pipeline)."""
    if not player_ids:
        return {}
    redis = get_redis()
    pipe = redis.pipeline()
    for player_id in player_ids:
        pipe.hgetall(Keys.user(player_id))
    results = await pipe.execute()
    return {
        player_id: _to_public(player_id, data)
        for player_id, data in zip(player_ids, results)
        if data
    }


async def update_profile(player_id: str, username: str, avatar: str) -> UserPublic | None:
    """Met a jour le pseudo et l'avatar d'un joueur existant."""
    redis = get_redis()
    if not await redis.exists(Keys.user(player_id)):
        return None
    if avatar not in AVATARS:
        avatar = AVATARS[0]
    await redis.hset(
        Keys.user(player_id), mapping={"username": username.strip(), "avatar": avatar}
    )
    await redis.expire(Keys.user(player_id), settings.session_ttl)
    return await get_user(player_id)


async def resolve_session(token: str | None) -> str | None:
    """Retrouve l'identifiant du joueur a partir de son jeton de session.

    Le profil doit exister : si le HASH a expire, la session n'a plus de sens.
    """
    if not token:
        return None
    redis = get_redis()
    player_id = await redis.get(Keys.session(token))
    if not player_id:
        return None
    if not await redis.exists(Keys.user(player_id)):
        return None
    # Toute utilisation reelle prolonge la session
    await touch_user(player_id, token)
    return player_id


async def record_game_result(player_id: str, history_entry: str) -> None:
    """Ajoute la partie terminee a l'historique de la session du joueur.

    LPUSH place la partie la plus recente en tete, LTRIM limite la liste,
    et EXPIRE garantit que l'historique disparait avec la session.
    """
    redis = get_redis()
    pipe = redis.pipeline()
    pipe.lpush(Keys.user_history(player_id), history_entry)
    pipe.ltrim(Keys.user_history(player_id), 0, settings.max_history - 1)
    pipe.expire(Keys.user_history(player_id), settings.session_ttl)
    await pipe.execute()
