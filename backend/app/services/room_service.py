"""Gestion des salons de jeu : creation, arrivee et depart des joueurs.

Les operations sensibles (rejoindre, demarrer) utilisent des scripts Lua :
Redis les execute de maniere atomique, ce qui evite qu'un salon depasse
sa capacite quand deux joueurs cliquent exactement en meme temps.
"""

import random
import time
import uuid

from ..config import settings
from ..redis_client import Keys, get_redis, temporary_room_keys
from ..schemas import RoomCreate
from . import quiz_service

# Alphabet sans caracteres ambigus (pas de O/0 ni de I/1)
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

# Codes de retour du script Lua "rejoindre"
JOIN_OK = 1
JOIN_UNKNOWN_ROOM = -1
JOIN_ALREADY_STARTED = -2
JOIN_ROOM_FULL = -3

# Script atomique : verifie l'existence, le statut et la capacite avant SADD
JOIN_SCRIPT = """
local roomKey = KEYS[1]
local playersKey = KEYS[2]
local playerId = ARGV[1]

if redis.call('EXISTS', roomKey) == 0 then return -1 end
if redis.call('SISMEMBER', playersKey, playerId) == 1 then return 1 end

local status = redis.call('HGET', roomKey, 'status')
if status ~= 'waiting' then return -2 end

local maxPlayers = tonumber(redis.call('HGET', roomKey, 'max_players'))
if redis.call('SCARD', playersKey) >= maxPlayers then return -3 end

redis.call('SADD', playersKey, playerId)
return 1
"""

# Script atomique : seul le premier appel passe le statut waiting -> starting
START_SCRIPT = """
local roomKey = KEYS[1]
local playersKey = KEYS[2]
local hostId = ARGV[1]

if redis.call('EXISTS', roomKey) == 0 then return -1 end
if redis.call('HGET', roomKey, 'host_id') ~= hostId then return -2 end
if redis.call('HGET', roomKey, 'status') ~= 'waiting' then return -3 end
if redis.call('SCARD', playersKey) < 2 then return -4 end

redis.call('HSET', roomKey, 'status', 'starting')
return 1
"""


async def _generate_code() -> str:
    """Genere un code unique de six caracteres.

    HSETNX ne cree le champ que s'il n'existe pas : c'est notre reservation
    atomique du code, deux salons ne peuvent pas obtenir le meme.
    """
    redis = get_redis()
    for _ in range(20):
        code = "".join(random.choices(CODE_ALPHABET, k=6))
        if await redis.hsetnx(Keys.room(code), "created_at", str(time.time())):
            return code
    raise RuntimeError("Impossible de generer un code de salon unique")


async def create_room(host_id: str, config: RoomCreate) -> str:
    """Cree le salon (HASH) et y place l'hote (SET)."""
    redis = get_redis()
    code = await _generate_code()

    await redis.hset(
        Keys.room(code),
        mapping={
            "name": config.name.strip(),
            "host_id": host_id,
            "category": config.category,
            "difficulty": config.difficulty,
            "max_players": str(config.max_players),
            "question_count": str(config.question_count),
            "time_per_question": str(config.time_per_question),
            "current_question": "-1",
            "status": "waiting",
            "game_id": uuid.uuid4().hex[:12],
        },
    )
    await redis.sadd(Keys.room_players(code), host_id)
    await redis.zadd(Keys.room_scores(code), {host_id: 0})
    await touch_room(code)
    return code


async def touch_room(code: str) -> None:
    """Repousse l'expiration de toutes les cles du salon.

    Appelee a chaque activite reelle (creation, arrivee, depart, nouvelle
    question) : tant qu'une partie se joue, aucune de ses cles ne peut
    disparaitre. La deadline est volontairement exclue, elle garde son
    propre delai court, independant de l'heure de session.
    """
    redis = get_redis()
    raw_count = await redis.hget(Keys.room(code), "question_count")
    question_count = int(raw_count or 0)
    player_ids = await get_player_ids(code)

    deadline_key = Keys.room_deadline(code)
    pipe = redis.pipeline()
    for key in temporary_room_keys(code, question_count, player_ids):
        if key != deadline_key:
            # EXPIRE sur une cle absente ne fait rien : c'est sans risque
            pipe.expire(key, settings.session_ttl)
    await pipe.execute()


async def get_room(code: str) -> dict | None:
    """Lit la configuration du salon."""
    data = await get_redis().hgetall(Keys.room(code))
    if not data or "status" not in data:
        return None
    return {
        "code": code,
        "name": data.get("name", ""),
        "host_id": data.get("host_id", ""),
        "category": data.get("category", "all"),
        "difficulty": data.get("difficulty", "moyen"),
        "max_players": int(data.get("max_players", 4)),
        "question_count": int(data.get("question_count", 10)),
        "time_per_question": int(data.get("time_per_question", 15)),
        "current_question": int(data.get("current_question", -1)),
        "status": data.get("status", "waiting"),
        "created_at": float(data.get("created_at", 0)),
        "game_id": data.get("game_id", ""),
    }


async def get_player_ids(code: str) -> list[str]:
    """SMEMBERS : identifiants des joueurs presents dans le salon."""
    return list(await get_redis().smembers(Keys.room_players(code)))


async def player_count(code: str) -> int:
    """SCARD : nombre de joueurs sans charger toute la liste."""
    return await get_redis().scard(Keys.room_players(code))


async def is_in_room(code: str, player_id: str) -> bool:
    """SISMEMBER : test d'appartenance en O(1)."""
    return bool(await get_redis().sismember(Keys.room_players(code), player_id))


async def join_room(code: str, player_id: str) -> int:
    """Rejoint un salon de maniere atomique. Retourne un code JOIN_*."""
    redis = get_redis()
    result = await redis.eval(
        JOIN_SCRIPT, 2, Keys.room(code), Keys.room_players(code), player_id
    )
    if result == JOIN_OK:
        await redis.zadd(Keys.room_scores(code), {player_id: 0}, nx=True)
        await touch_room(code)
    return int(result)


async def leave_room(code: str, player_id: str) -> dict | None:
    """Retire un joueur du salon et transfere l'hote si necessaire."""
    redis = get_redis()
    await redis.srem(Keys.room_players(code), player_id)

    room = await get_room(code)
    if room is None:
        return None

    remaining = await get_player_ids(code)
    if not remaining:
        # Salon vide : on supprime immediatement toutes ses cles temporaires
        await delete_room(code, room["question_count"], [player_id])
        return None

    # Si l'hote part, le plus ancien joueur restant reprend le role
    if room["host_id"] == player_id:
        new_host = sorted(remaining)[0]
        await redis.hset(Keys.room(code), "host_id", new_host)
        room["host_id"] = new_host

    await touch_room(code)
    return room


async def delete_room(code: str, question_count: int, player_ids: list[str]) -> None:
    """Supprime toutes les cles temporaires d'un salon."""
    keys = temporary_room_keys(code, question_count, player_ids)
    await get_redis().delete(*keys)


async def claim_start(code: str, host_id: str) -> int:
    """Passe le salon en 'starting'. Un seul appel peut reussir."""
    result = await get_redis().eval(
        START_SCRIPT, 2, Keys.room(code), Keys.room_players(code), host_id
    )
    return int(result)


async def set_status(code: str, status: str) -> None:
    await get_redis().hset(Keys.room(code), "status", status)


async def prepare_questions(code: str, room: dict) -> int:
    """Tire les questions de la partie et les stocke dans une LIST ordonnee.

    Tous les joueurs du salon liront exactement la meme liste, dans le
    meme ordre : c'est ce qui garantit une partie synchronisee.
    """
    redis = get_redis()
    question_ids = await quiz_service.pick_question_ids(
        room["category"], room["difficulty"], room["question_count"]
    )
    if not question_ids:
        return 0

    await redis.delete(Keys.room_questions(code))
    await redis.rpush(Keys.room_questions(code), *question_ids)
    await redis.expire(Keys.room_questions(code), settings.session_ttl)
    return len(question_ids)


async def get_question_id(code: str, index: int) -> str | None:
    """LINDEX : lecture directe de la n-ieme question de la partie."""
    return await get_redis().lindex(Keys.room_questions(code), index)


async def get_question_ids(code: str) -> list[str]:
    """LRANGE : toute la liste des questions de la partie."""
    return list(await get_redis().lrange(Keys.room_questions(code), 0, -1))


async def reset_for_replay(code: str) -> dict | None:
    """Prepare une nouvelle partie avec le meme groupe de joueurs."""
    redis = get_redis()
    room = await get_room(code)
    if room is None:
        return None

    player_ids = await get_player_ids(code)
    # On efface uniquement les donnees de la partie precedente
    pipe = redis.pipeline()
    for index in range(room["question_count"]):
        pipe.delete(Keys.answered(code, index))
        pipe.delete(Keys.answers(code, index))
    for player_id in player_ids:
        pipe.delete(Keys.room_stats(code, player_id))
    pipe.delete(Keys.room_scores(code))
    pipe.delete(Keys.room_questions(code))
    pipe.delete(Keys.room_deadline(code))
    await pipe.execute()

    if player_ids:
        await redis.zadd(Keys.room_scores(code), {pid: 0 for pid in player_ids})

    await redis.hset(
        Keys.room(code),
        mapping={
            "status": "waiting",
            "current_question": "-1",
            "game_id": uuid.uuid4().hex[:12],
        },
    )
    await touch_room(code)
    return await get_room(code)
