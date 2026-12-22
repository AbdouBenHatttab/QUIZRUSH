"""Point d'entree WebSocket : un seul socket par joueur et par salon."""

import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..schemas import RoomPublic
from ..services import room_service, score_service, timer_service, user_service
from ..services.websocket_manager import manager
from .rooms import build_room_payload

router = APIRouter()

# Codes de fermeture personnalises (interpretes par le frontend)
CLOSE_BAD_SESSION = 4401
CLOSE_UNKNOWN_ROOM = 4404
CLOSE_NOT_IN_ROOM = 4403


@router.websocket("/ws/{room_code}")
async def room_socket(websocket: WebSocket, room_code: str, token: str = ""):
    """Canal temps reel d'un salon.

    Le socket ne sert qu'au transport : tout l'etat du jeu reste dans Redis.
    """
    room_code = room_code.upper()
    await websocket.accept()

    player_id = await user_service.resolve_session(token)
    if not player_id:
        await websocket.close(code=CLOSE_BAD_SESSION)
        return

    room = await room_service.get_room(room_code)
    if room is None:
        await websocket.close(code=CLOSE_UNKNOWN_ROOM)
        return

    if not await room_service.is_in_room(room_code, player_id):
        await websocket.close(code=CLOSE_NOT_IN_ROOM)
        return

    await manager.connect(room_code, player_id, websocket)

    # Etat complet envoye immediatement : permet de reprendre une partie
    # apres un rafraichissement de page.
    state = await timer_service.recover_state(room_code, player_id)
    payload = await build_room_payload(room_code)
    state["room"] = RoomPublic(**payload).model_dump()
    await manager.send_to(room_code, player_id, "connected", {"player_id": player_id, "state": state})

    await manager.broadcast(
        room_code,
        "player_reconnected",
        {"player_id": player_id, "room": RoomPublic(**payload).model_dump()},
    )

    try:
        while True:
            raw = await websocket.receive_text()
            await _handle_message(room_code, player_id, raw)
    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(room_code, player_id, websocket)
        if await room_service.get_room(room_code) is not None:
            room_payload = await build_room_payload(room_code)
            await manager.broadcast(
                room_code,
                "player_disconnected",
                {"player_id": player_id, "room": RoomPublic(**room_payload).model_dump()},
            )


async def _handle_message(code: str, player_id: str, raw: str) -> None:
    """Traite un message envoye par un client."""
    try:
        message = json.loads(raw)
    except json.JSONDecodeError:
        return

    action = message.get("action")
    data = message.get("data") or {}

    if action == "ping":
        await manager.send_to(code, player_id, "pong", {})
        return

    if action == "submit_answer":
        await _submit_answer(code, player_id, data)
        return

    if action == "request_state":
        state = await timer_service.recover_state(code, player_id)
        await manager.send_to(code, player_id, "state", state)


async def _submit_answer(code: str, player_id: str, data: dict) -> None:
    """Enregistre une reponse. Le serveur recalcule tout lui-meme."""
    index = data.get("question_index")
    choice = data.get("answer")
    if not isinstance(index, int) or choice not in ("a", "b", "c", "d"):
        await manager.send_to(code, player_id, "error", {"message": "Reponse invalide."})
        return

    result = await score_service.submit_answer(code, index, player_id, choice)

    if result == score_service.SUBMIT_DUPLICATE:
        await manager.send_to(
            code, player_id, "answer_rejected", {"reason": "Vous avez deja repondu."}
        )
        return
    if result in (score_service.SUBMIT_TOO_LATE, score_service.SUBMIT_NO_QUESTION):
        await manager.send_to(
            code, player_id, "answer_rejected", {"reason": "Temps ecoule."}
        )
        return
    if result == score_service.SUBMIT_WRONG_INDEX:
        await manager.send_to(
            code, player_id, "answer_rejected", {"reason": "Question deja terminee."}
        )
        return

    # Confirmation privee : le joueur sait que sa reponse est verrouillee
    await manager.send_to(
        code, player_id, "answer_submitted", {"question_index": index, "answer": choice}
    )

    # Information publique : qui a repondu, sans reveler le choix
    total_players = await room_service.player_count(code)
    await manager.broadcast(
        code,
        "player_answered",
        {
            "player_id": player_id,
            "answered_count": result,
            "total_players": total_players,
        },
    )
