"""Gestion des connexions WebSocket et diffusion via Redis Pub/Sub.

Principe : les sockets ouverts vivent en memoire du processus FastAPI,
mais tout message passe d'abord par un canal Redis (room:{code}:events).
L'etat partage du jeu reste dans Redis, donc un joueur qui recharge sa
page retrouve la partie meme s'il a rate des messages Pub/Sub.
"""

import asyncio
import json

from fastapi import WebSocket

from ..redis_client import Keys, get_redis

EVENTS_PATTERN = "room:*:events"


class WebSocketManager:
    def __init__(self) -> None:
        # code du salon -> { player_id -> WebSocket }
        self._rooms: dict[str, dict[str, WebSocket]] = {}
        self._listener: asyncio.Task | None = None
        self._lock = asyncio.Lock()

    # ------------------------------------------------------------------
    # Connexions
    # ------------------------------------------------------------------
    async def connect(self, code: str, player_id: str, websocket: WebSocket) -> None:
        """Enregistre un socket. Une connexion plus ancienne du meme joueur
        (onglet duplique) est fermee pour eviter les doublons."""
        async with self._lock:
            room = self._rooms.setdefault(code, {})
            previous = room.get(player_id)
            room[player_id] = websocket

        if previous is not None and previous is not websocket:
            try:
                await previous.close(code=4000)
            except Exception:
                pass

    async def disconnect(self, code: str, player_id: str, websocket: WebSocket) -> None:
        async with self._lock:
            room = self._rooms.get(code)
            if not room:
                return
            # On ne retire que si le socket enregistre est bien celui qui se ferme
            if room.get(player_id) is websocket:
                room.pop(player_id, None)
            if not room:
                self._rooms.pop(code, None)

    def connected_players(self, code: str) -> set[str]:
        return set(self._rooms.get(code, {}).keys())

    def is_connected(self, code: str, player_id: str) -> bool:
        return player_id in self._rooms.get(code, {})

    # ------------------------------------------------------------------
    # Diffusion
    # ------------------------------------------------------------------
    async def broadcast(self, code: str, event: str, data: dict | None = None) -> None:
        """Publie un evenement sur le canal Redis du salon."""
        message = json.dumps({"event": event, "data": data or {}}, ensure_ascii=False)
        await get_redis().publish(Keys.room_events(code), message)

    async def send_to(
        self, code: str, player_id: str, event: str, data: dict | None = None
    ) -> None:
        """Envoie un message prive a un seul joueur (sans passer par Pub/Sub)."""
        websocket = self._rooms.get(code, {}).get(player_id)
        if websocket is None:
            return
        try:
            await websocket.send_text(
                json.dumps({"event": event, "data": data or {}}, ensure_ascii=False)
            )
        except Exception:
            pass

    async def _deliver(self, code: str, message: str) -> None:
        """Transmet un message recu de Redis a tous les sockets locaux."""
        targets = list(self._rooms.get(code, {}).items())
        for player_id, websocket in targets:
            try:
                await websocket.send_text(message)
            except Exception:
                await self.disconnect(code, player_id, websocket)

    # ------------------------------------------------------------------
    # Abonnement Redis
    # ------------------------------------------------------------------
    async def start_listener(self) -> None:
        if self._listener is None:
            self._listener = asyncio.create_task(self._listen())

    async def stop_listener(self) -> None:
        if self._listener is not None:
            self._listener.cancel()
            self._listener = None

    async def _listen(self) -> None:
        """Boucle d'ecoute PSUBSCRIBE sur tous les canaux de salon."""
        pubsub = get_redis().pubsub()
        await pubsub.psubscribe(EVENTS_PATTERN)
        try:
            async for message in pubsub.listen():
                if message.get("type") != "pmessage":
                    continue
                channel = message["channel"]          # room:ABC123:events
                code = channel.split(":")[1]
                await self._deliver(code, message["data"])
        except asyncio.CancelledError:
            pass
        finally:
            await pubsub.aclose()


manager = WebSocketManager()
