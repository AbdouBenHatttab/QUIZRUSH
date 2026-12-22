"""Gestion des profils joueurs (Redis HASH) et des sessions (Redis STRING)."""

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
        games_played=int(data.get("games_played", 0)),
        total_score=int(data.get("total_score", 0)),
        victories=int(data.get("victories", 0)),
        created_at=float(data.get("created_at", 0)),
    )


async def create_user(username: str, avatar: str) -> tuple[UserPublic, str]:
    """Cree un profil joueur et un jeton de session.

    Le profil est persistant (pas de TTL), la session expire apres 7 jours.
    """
    redis = get_redis()
    player_id = uuid.uuid4().hex[:12]
    if avatar not in AVATARS:
        avatar = AVATARS[0]

    profile = {
        "username": username.strip(),
        "avatar": avatar,
        "created_at": str(time.time()),
        "games_played": "0",
        "total_score": "0",
        "victories": "0",
    }
    # HSET ecrit tous les champs du profil en une seule commande
    await redis.hset(Keys.user(player_id), mapping=profile)

    # Le joueur apparait dans le classement global avec un score de 0
    await redis.zadd(Keys.global_leaderboard(), {player_id: 0}, nx=True)

    token = secrets.token_urlsafe(24)
    await redis.set(Keys.session(token), player_id, ex=settings.session_ttl)

    return _to_public(player_id, profile), token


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
    return await get_user(player_id)


async def resolve_session(token: str | None) -> str | None:
    """Retrouve l'identifiant du joueur a partir de son jeton de session."""
    if not token:
        return None
    redis = get_redis()
    player_id = await redis.get(Keys.session(token))
    if player_id:
        # On prolonge la session a chaque utilisation
        await redis.expire(Keys.session(token), settings.session_ttl)
    return player_id


async def record_game_result(
    player_id: str, score: int, is_winner: bool, history_entry: str
) -> None:
    """Met a jour les statistiques persistantes du joueur apres une partie.

    HINCRBY et ZINCRBY sont atomiques : plusieurs parties simultanees
    ne peuvent pas se marcher dessus.
    """
    redis = get_redis()
    pipe = redis.pipeline()
    pipe.hincrby(Keys.user(player_id), "games_played", 1)
    pipe.hincrby(Keys.user(player_id), "total_score", score)
    if is_winner:
        pipe.hincrby(Keys.user(player_id), "victories", 1)
    pipe.zincrby(Keys.global_leaderboard(), score, player_id)
    # LPUSH + LTRIM : on garde seulement les 50 dernieres parties
    pipe.lpush(Keys.user_history(player_id), history_entry)
    pipe.ltrim(Keys.user_history(player_id), 0, settings.max_history - 1)
    await pipe.execute()
