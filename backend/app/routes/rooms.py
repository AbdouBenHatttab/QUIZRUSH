"""Routes liees aux salons de jeu."""

from fastapi import APIRouter, Depends, HTTPException

from ..schemas import KickRequest, RoomCreate, RoomPlayer, RoomPublic
from ..services import (
    quiz_service,
    room_service,
    score_service,
    timer_service,
    user_service,
)
from ..services.websocket_manager import manager
from . import current_player_id

router = APIRouter(prefix="/rooms", tags=["Salons"])


async def build_room_payload(code: str, room: dict | None = None) -> dict:
    """Assemble la vue complete d'un salon : configuration + joueurs + scores."""
    if room is None:
        room = await room_service.get_room(code)
    if room is None:
        raise HTTPException(status_code=404, detail="Salon introuvable.")

    player_ids = await room_service.get_player_ids(code)
    profiles = await user_service.get_users(player_ids)
    scores = {entry["player_id"]: entry["score"] for entry in await score_service.room_leaderboard(code)}

    players = [
        RoomPlayer(
            id=player_id,
            username=profiles[player_id].username,
            avatar=profiles[player_id].avatar,
            is_host=player_id == room["host_id"],
            connected=manager.is_connected(code, player_id),
            score=scores.get(player_id, 0),
        )
        for player_id in player_ids
        if player_id in profiles
    ]
    players.sort(key=lambda player: (not player.is_host, player.username.lower()))

    return {**room, "players": players}


async def broadcast_room(code: str) -> None:
    """Previent tous les clients qu'un salon a change."""
    payload = await build_room_payload(code)
    await manager.broadcast(
        code, "room_updated", {"room": RoomPublic(**payload).model_dump()}
    )


@router.post("", response_model=RoomPublic, status_code=201)
async def create_room(payload: RoomCreate, player_id: str = Depends(current_player_id)):
    """Cree un salon et place l'hote dedans."""
    if payload.category != "all" and payload.category not in quiz_service.CATEGORY_IDS:
        raise HTTPException(status_code=422, detail="Categorie inconnue.")

    available = await quiz_service.count_available(payload.category, payload.difficulty)
    if available < payload.question_count:
        raise HTTPException(
            status_code=409,
            detail="Pas assez de questions disponibles pour cette configuration.",
        )

    code = await room_service.create_room(player_id, payload)
    return RoomPublic(**await build_room_payload(code))


@router.get("/{code}", response_model=RoomPublic)
async def get_room(code: str):
    """Etat public d'un salon."""
    return RoomPublic(**await build_room_payload(code.upper()))


@router.post("/{code}/join", response_model=RoomPublic)
async def join_room(code: str, player_id: str = Depends(current_player_id)):
    """Rejoint un salon existant (verification atomique de la capacite)."""
    code = code.upper()
    result = await room_service.join_room(code, player_id)

    if result == room_service.JOIN_UNKNOWN_ROOM:
        raise HTTPException(status_code=404, detail="Ce code de salon n'existe pas.")
    if result == room_service.JOIN_ALREADY_STARTED:
        raise HTTPException(status_code=409, detail="La partie a deja commence.")
    if result == room_service.JOIN_ROOM_FULL:
        raise HTTPException(status_code=409, detail="Le salon est complet.")

    payload = await build_room_payload(code)
    await manager.broadcast(
        code, "player_joined", {"player_id": player_id, "room": RoomPublic(**payload).model_dump()}
    )
    return RoomPublic(**payload)


@router.post("/{code}/leave", status_code=204)
async def leave_room(code: str, player_id: str = Depends(current_player_id)):
    """Quitte un salon."""
    code = code.upper()
    room = await room_service.leave_room(code, player_id)
    if room is not None:
        payload = await build_room_payload(code, room)
        await manager.broadcast(
            code,
            "player_left",
            {"player_id": player_id, "room": RoomPublic(**payload).model_dump()},
        )
    else:
        timer_service.stop_game(code)


@router.post("/{code}/kick", response_model=RoomPublic)
async def kick_player(
    code: str, payload: KickRequest, player_id: str = Depends(current_player_id)
):
    """L'hote retire un joueur avant le debut de la partie."""
    code = code.upper()
    room = await room_service.get_room(code)
    if room is None:
        raise HTTPException(status_code=404, detail="Salon introuvable.")
    if room["host_id"] != player_id:
        raise HTTPException(status_code=403, detail="Seul l'hote peut exclure un joueur.")
    if room["status"] != "waiting":
        raise HTTPException(status_code=409, detail="La partie a deja commence.")
    if payload.player_id == player_id:
        raise HTTPException(status_code=422, detail="L'hote ne peut pas s'exclure.")

    await room_service.leave_room(code, payload.player_id)
    await manager.send_to(code, payload.player_id, "kicked", {"room_code": code})

    room_payload = await build_room_payload(code)
    await manager.broadcast(
        code,
        "player_left",
        {"player_id": payload.player_id, "room": RoomPublic(**room_payload).model_dump()},
    )
    return RoomPublic(**room_payload)


@router.post("/{code}/start", status_code=202)
async def start_game(code: str, player_id: str = Depends(current_player_id)):
    """Lance la partie. Seul l'hote peut le faire, et une seule fois."""
    code = code.upper()
    result = await room_service.claim_start(code, player_id)

    if result == -1:
        raise HTTPException(status_code=404, detail="Salon introuvable.")
    if result == -2:
        raise HTTPException(status_code=403, detail="Seul l'hote peut lancer la partie.")
    if result == -3:
        raise HTTPException(status_code=409, detail="La partie est deja lancee.")
    if result == -4:
        raise HTTPException(status_code=409, detail="Il faut au moins deux joueurs.")

    timer_service.launch_game(code)
    return {"status": "starting"}


@router.post("/{code}/restart", response_model=RoomPublic)
async def restart_room(code: str, player_id: str = Depends(current_player_id)):
    """Rejoue avec le meme groupe : nouvelles questions, scores remis a zero."""
    code = code.upper()
    room = await room_service.get_room(code)
    if room is None:
        raise HTTPException(status_code=404, detail="Salon introuvable.")
    if room["host_id"] != player_id:
        raise HTTPException(status_code=403, detail="Seul l'hote peut relancer la partie.")
    if room["status"] not in ("finished", "waiting"):
        raise HTTPException(status_code=409, detail="Une partie est en cours.")

    timer_service.stop_game(code)
    await room_service.reset_for_replay(code)

    payload = await build_room_payload(code)
    await manager.broadcast(
        code, "game_restarted", {"room": RoomPublic(**payload).model_dump()}
    )
    return RoomPublic(**payload)


@router.get("/{code}/scores")
async def get_room_scores(code: str):
    """Classement en direct du salon (Redis Sorted Set)."""
    code = code.upper()
    if await room_service.get_room(code) is None:
        raise HTTPException(status_code=404, detail="Salon introuvable.")
    return await score_service.room_leaderboard(code)
