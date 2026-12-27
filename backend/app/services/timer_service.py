"""Moteur de jeu : deroulement synchronise d'une partie.

Le serveur est la seule autorite : il decide quand une question commence,
quand elle se termine, et combien de points chaque joueur recoit.
Le frontend ne fait qu'afficher ce que le serveur annonce.
"""

import asyncio
import time

from ..config import settings
from ..redis_client import Keys, get_redis
from . import quiz_service, room_service, score_service
from .websocket_manager import manager

# Taches de partie en cours, une par salon
_games: dict[str, asyncio.Task] = {}

# Petit delai avant le depart de la premiere question : il compense la
# latence reseau pour que tous les joueurs voient le meme chronometre.
QUESTION_LEAD = 0.4
POLL_INTERVAL = 0.15


def is_running(code: str) -> bool:
    task = _games.get(code)
    return task is not None and not task.done()


def launch_game(code: str) -> None:
    """Demarre la boucle de jeu en tache de fond."""
    if is_running(code):
        return
    _games[code] = asyncio.create_task(_run_game(code))


def stop_game(code: str) -> None:
    task = _games.pop(code, None)
    if task is not None and not task.done():
        task.cancel()


def stop_all() -> None:
    for code in list(_games):
        stop_game(code)


async def _run_game(code: str) -> None:
    """Deroule la partie du debut a la fin."""
    try:
        room = await room_service.get_room(code)
        if room is None:
            return

        prepared = await room_service.prepare_questions(code, room)
        if prepared == 0:
            await room_service.set_status(code, "waiting")
            await manager.broadcast(
                code, "error", {"message": "Aucune question disponible pour cette configuration."}
            )
            return

        await manager.broadcast(
            code,
            "game_starting",
            {"question_count": prepared, "time_per_question": room["time_per_question"]},
        )

        # Compte a rebours synchronise 3 - 2 - 1 - GO
        for value in range(settings.countdown_seconds, 0, -1):
            await manager.broadcast(code, "countdown", {"value": value})
            await asyncio.sleep(1)
        await manager.broadcast(code, "countdown", {"value": 0, "label": "GO"})
        await asyncio.sleep(0.8)

        await room_service.set_status(code, "playing")
        await get_redis().set(Keys.room_started_at(code), str(time.time()), ex=settings.room_ttl)

        for index in range(prepared):
            still_playing = await _play_question(code, room, index, prepared)
            if not still_playing:
                return

        await _finish_game(code)

    except asyncio.CancelledError:
        raise
    except Exception as error:  # pragma: no cover - securite d'execution
        await manager.broadcast(code, "error", {"message": f"Erreur de partie : {error}"})
        await room_service.set_status(code, "waiting")
    finally:
        _games.pop(code, None)


async def _play_question(code: str, room: dict, index: int, total: int) -> bool:
    """Joue une question. Retourne False si la partie doit s'arreter."""
    redis = get_redis()

    player_ids = await room_service.get_player_ids(code)
    if len(player_ids) < 1:
        await room_service.set_status(code, "waiting")
        return False

    question_id = await room_service.get_question_id(code, index)
    if question_id is None:
        return False

    question = await quiz_service.get_question(question_id)
    if question is None:
        return False

    duration = room["time_per_question"]
    deadline = time.time() + duration + QUESTION_LEAD

    # La deadline vit dans Redis : c'est la reference unique pour tous
    await redis.hset(Keys.room(code), "current_question", str(index))
    await redis.set(Keys.room_deadline(code), str(deadline), ex=duration + 30)
    await redis.delete(Keys.answered(code, index), Keys.answers(code, index))

    await manager.broadcast(
        code,
        "question_started",
        {
            "question": quiz_service.to_public(question, question_id, index, total),
            "deadline": deadline,
            "server_time": time.time(),
            "duration": duration,
            "player_count": len(player_ids),
        },
    )

    # Attente : fin du temps imparti, ou tous les joueurs presents ont repondu.
    # On n'attend que les joueurs reellement connectes : si quelqu'un a ferme
    # son onglet, la partie ne reste pas bloquee jusqu'a la fin du chronometre.
    while time.time() < deadline:
        answered = await score_service.answered_players(code, index)
        waiting_for = manager.connected_players(code) - answered
        if not waiting_for and answered:
            break
        await asyncio.sleep(POLL_INTERVAL)

    await redis.delete(Keys.room_deadline(code))

    player_ids = await room_service.get_player_ids(code)
    outcomes = await score_service.grade_question(
        code, index, question["correct_answer"], deadline, duration, player_ids
    )
    leaderboard = await score_service.room_leaderboard(code)

    await manager.broadcast(
        code,
        "question_ended",
        {
            "index": index,
            "correct_answer": question["correct_answer"],
            "outcomes": outcomes,
            "leaderboard": leaderboard,
            "is_last": index == total - 1,
        },
    )

    await asyncio.sleep(settings.reveal_duration)
    return True


async def _finish_game(code: str) -> None:
    """Calcule les resultats finaux et libere les donnees temporaires."""
    room = await room_service.get_room(code)
    if room is None:
        return

    player_ids = await room_service.get_player_ids(code)
    results = await score_service.build_results(code, room, player_ids)

    await room_service.set_status(code, "finished")
    await manager.broadcast(code, "game_finished", {"results": results})

    # Les donnees de partie ne sont plus utiles : on leur pose un TTL
    await room_service.expire_game_data(code, room["question_count"], player_ids)
    await room_service.touch_room(code)


async def recover_state(code: str, player_id: str) -> dict:
    """Etat complet d'un joueur qui se (re)connecte en pleine partie.

    Tout est relu depuis Redis, aucune information n'est gardee en memoire.
    """
    room = await room_service.get_room(code)
    if room is None:
        return {}

    state: dict = {
        "room": room,
        "leaderboard": await score_service.room_leaderboard(code),
    }

    index = room["current_question"]
    if room["status"] == "playing" and index >= 0:
        raw_deadline = await get_redis().get(Keys.room_deadline(code))
        question_id = await room_service.get_question_id(code, index)
        question = await quiz_service.get_question(question_id) if question_id else None
        if question and raw_deadline:
            state["question"] = quiz_service.to_public(
                question, question_id, index, room["question_count"]
            )
            state["deadline"] = float(raw_deadline)
            state["server_time"] = time.time()
            state["duration"] = room["time_per_question"]
            answered = await score_service.answered_players(code, index)
            state["already_answered"] = player_id in answered
            state["answered_ids"] = sorted(answered)
            state["answered_count"] = len(answered)

    if room["status"] == "finished":
        state["results"] = await score_service.get_results(room["game_id"])

    return state
