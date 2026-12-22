"""Enregistrement des reponses, calcul des points et classements.

Regle de calcul (toujours faite cote serveur) :
  bonne reponse  -> 100 points + bonus de rapidite (jusqu'a 100)
  mauvaise       -> -25 points
  pas de reponse -> 0 point
"""

import json
import time

from ..redis_client import Keys, get_redis
from . import user_service

# Codes de retour du script Lua d'enregistrement d'une reponse
SUBMIT_NO_QUESTION = -1
SUBMIT_TOO_LATE = -2
SUBMIT_DUPLICATE = -3
SUBMIT_WRONG_INDEX = -4

# Script atomique : empeche les doubles reponses et les reponses en retard.
# SADD renvoie 0 si le joueur etait deja dans le SET des repondants.
SUBMIT_SCRIPT = """
local roomKey = KEYS[1]
local deadlineKey = KEYS[2]
local answeredKey = KEYS[3]
local answersKey = KEYS[4]

local playerId = ARGV[1]
local choice = ARGV[2]
local now = tonumber(ARGV[3])
local index = ARGV[4]

if redis.call('HGET', roomKey, 'current_question') ~= index then return -4 end

local deadline = redis.call('GET', deadlineKey)
if not deadline then return -1 end
if now > tonumber(deadline) then return -2 end

if redis.call('SADD', answeredKey, playerId) == 0 then return -3 end

redis.call('HSET', answersKey, playerId, choice .. ':' .. ARGV[3])
return redis.call('SCARD', answeredKey)
"""


def compute_points(is_correct: bool, elapsed: float, total_time: float) -> int:
    """Applique la formule de score. Jamais appelee avec des donnees du client."""
    if not is_correct:
        return -25
    remaining = max(0.0, total_time - elapsed)
    return 100 + round(100 * remaining / total_time)


async def submit_answer(
    code: str, index: int, player_id: str, choice: str
) -> int:
    """Enregistre la reponse d'un joueur. Retourne le nombre de repondants
    ou un code SUBMIT_* negatif en cas de refus."""
    result = await get_redis().eval(
        SUBMIT_SCRIPT,
        4,
        Keys.room(code),
        Keys.room_deadline(code),
        Keys.answered(code, index),
        Keys.answers(code, index),
        player_id,
        choice,
        str(time.time()),
        str(index),
    )
    return int(result)


async def answered_count(code: str, index: int) -> int:
    """SCARD sur le SET des joueurs ayant repondu."""
    return await get_redis().scard(Keys.answered(code, index))


async def has_answered(code: str, index: int, player_id: str) -> bool:
    return bool(await get_redis().sismember(Keys.answered(code, index), player_id))


async def grade_question(
    code: str,
    index: int,
    correct_answer: str,
    deadline: float,
    total_time: float,
    player_ids: list[str],
) -> dict[str, dict]:
    """Calcule les points de chaque joueur pour une question terminee.

    ZINCRBY met a jour le classement du salon de facon atomique.
    """
    redis = get_redis()
    raw_answers = await redis.hgetall(Keys.answers(code, index))

    outcomes: dict[str, dict] = {}
    pipe = redis.pipeline()

    for player_id in player_ids:
        raw = raw_answers.get(player_id)
        if not raw:
            outcomes[player_id] = {
                "answer": None,
                "correct": False,
                "points": 0,
                "time": total_time,
                "status": "missed",
            }
            pipe.hincrby(Keys.room_stats(code, player_id), "missed", 1)
            continue

        choice, _, timestamp = raw.partition(":")
        answered_at = float(timestamp)
        # Temps de reponse reel mesure par le serveur
        elapsed = max(0.0, total_time - (deadline - answered_at))
        elapsed = min(elapsed, total_time)
        is_correct = choice == correct_answer
        points = compute_points(is_correct, elapsed, total_time)

        outcomes[player_id] = {
            "answer": choice,
            "correct": is_correct,
            "points": points,
            "time": round(elapsed, 2),
            "status": "correct" if is_correct else "wrong",
        }

        pipe.zincrby(Keys.room_scores(code), points, player_id)
        pipe.hincrby(Keys.room_stats(code, player_id), "correct" if is_correct else "wrong", 1)
        pipe.hincrbyfloat(Keys.room_stats(code, player_id), "total_time", elapsed)
        pipe.hincrby(Keys.room_stats(code, player_id), "answered", 1)

    await pipe.execute()
    return outcomes


async def room_leaderboard(code: str) -> list[dict]:
    """ZREVRANGE : classement du salon trie du meilleur au moins bon."""
    redis = get_redis()
    rows = await redis.zrevrange(Keys.room_scores(code), 0, -1, withscores=True)
    profiles = await user_service.get_users([player_id for player_id, _ in rows])

    leaderboard = []
    for rank, (player_id, score) in enumerate(rows, start=1):
        profile = profiles.get(player_id)
        leaderboard.append(
            {
                "rank": rank,
                "player_id": player_id,
                "username": profile.username if profile else "Joueur",
                "avatar": profile.avatar if profile else "bolt",
                "score": int(score),
            }
        )
    return leaderboard


async def player_rank(code: str, player_id: str) -> int | None:
    """ZREVRANK : position d'un joueur sans lire tout le classement."""
    rank = await get_redis().zrevrank(Keys.room_scores(code), player_id)
    return None if rank is None else rank + 1


async def player_score(code: str, player_id: str) -> int:
    """ZSCORE : score courant d'un joueur."""
    score = await get_redis().zscore(Keys.room_scores(code), player_id)
    return int(score or 0)


async def global_leaderboard(limit: int = 100) -> list[dict]:
    """ZREVRANGE sur le classement global persistant.

    Seuls les joueurs ayant termine au moins une partie sont classes :
    un profil tout juste cree ne doit pas occuper une place.
    """
    redis = get_redis()
    rows = await redis.zrevrange(Keys.global_leaderboard(), 0, -1, withscores=True)
    profiles = await user_service.get_users([player_id for player_id, _ in rows])

    result = []
    rank = 0
    for player_id, score in rows:
        profile = profiles.get(player_id)
        if profile is None or profile.games_played == 0:
            continue
        rank += 1
        if rank > limit:
            break
        result.append(
            {
                "rank": rank,
                "player_id": player_id,
                "username": profile.username,
                "avatar": profile.avatar,
                "score": int(score),
                "games_played": profile.games_played,
                "victories": profile.victories,
            }
        )
    return result


async def global_rank(player_id: str) -> int | None:
    rank = await get_redis().zrevrank(Keys.global_leaderboard(), player_id)
    return None if rank is None else rank + 1


async def build_results(code: str, room: dict, player_ids: list[str]) -> dict:
    """Construit le resultat final et met a jour les donnees persistantes.

    HSETNX sert de garde : les resultats d'une partie ne sont ecrits
    qu'une seule fois, meme si deux taches terminent la partie.
    """
    redis = get_redis()
    game_id = room["game_id"]

    leaderboard = await room_leaderboard(code)
    pipe = redis.pipeline()
    for player_id in player_ids:
        pipe.hgetall(Keys.room_stats(code, player_id))
    stats_rows = await pipe.execute()
    stats = dict(zip(player_ids, stats_rows))

    ranking = []
    for entry in leaderboard:
        player_stats = stats.get(entry["player_id"], {}) or {}
        correct = int(player_stats.get("correct", 0))
        wrong = int(player_stats.get("wrong", 0))
        missed = int(player_stats.get("missed", 0))
        answered = int(player_stats.get("answered", 0))
        total_time = float(player_stats.get("total_time", 0))
        total_questions = max(1, correct + wrong + missed)

        ranking.append(
            {
                **entry,
                "correct": correct,
                "wrong": wrong,
                "missed": missed,
                "accuracy": round(100 * correct / total_questions, 1),
                "average_time": round(total_time / answered, 2) if answered else 0.0,
            }
        )

    results = {
        "game_id": game_id,
        "room_code": code,
        "room_name": room["name"],
        "category": room["category"],
        "difficulty": room["difficulty"],
        "question_count": room["question_count"],
        "finished_at": time.time(),
        "ranking": ranking,
    }

    # Garde anti double-traitement
    first_write = await redis.hsetnx(
        Keys.game_results(game_id), "payload", json.dumps(results, ensure_ascii=False)
    )
    if not first_write:
        stored = await redis.hget(Keys.game_results(game_id), "payload")
        return json.loads(stored)

    await redis.hset(
        Keys.game_results(game_id),
        mapping={
            "room_code": code,
            "finished_at": str(results["finished_at"]),
            "players": str(len(ranking)),
        },
    )

    # Mise a jour des profils et de l'historique de chaque joueur
    best_score = ranking[0]["score"] if ranking else 0
    for entry in ranking:
        history_entry = json.dumps(
            {
                "game_id": game_id,
                "played_at": results["finished_at"],
                "category": room["category"],
                "difficulty": room["difficulty"],
                "score": entry["score"],
                "rank": entry["rank"],
                "players": len(ranking),
                "correct": entry["correct"],
                "wrong": entry["wrong"],
                "missed": entry["missed"],
                "accuracy": entry["accuracy"],
                "average_time": entry["average_time"],
            },
            ensure_ascii=False,
        )
        is_winner = entry["rank"] == 1 and entry["score"] == best_score and len(ranking) > 1
        await user_service.record_game_result(
            entry["player_id"], entry["score"], is_winner, history_entry
        )

    return results


async def get_results(game_id: str) -> dict | None:
    payload = await get_redis().hget(Keys.game_results(game_id), "payload")
    return json.loads(payload) if payload else None


async def get_history(player_id: str, limit: int = 20) -> list[dict]:
    """LRANGE : les parties les plus recentes du joueur."""
    rows = await get_redis().lrange(Keys.user_history(player_id), 0, limit - 1)
    return [json.loads(row) for row in rows]
