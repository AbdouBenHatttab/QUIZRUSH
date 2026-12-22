"""Dependances communes aux routes."""

from fastapi import Header, HTTPException, status

from ..services import user_service


async def current_player_id(x_session_token: str | None = Header(default=None)) -> str:
    """Identifie le joueur a partir de son jeton de session (en-tete HTTP).

    Le jeton n'est jamais renvoye par les routes publiques : il reste
    prive, stocke uniquement dans l'onglet du navigateur du joueur.
    """
    player_id = await user_service.resolve_session(x_session_token)
    if not player_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalide ou expiree.",
        )
    return player_id
