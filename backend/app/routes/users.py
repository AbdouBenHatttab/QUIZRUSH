"""Routes liees aux joueurs."""

from fastapi import APIRouter, Depends, HTTPException, Query

from ..schemas import HistoryEntry, UserCreate, UserPublic, UserSession
from ..services import score_service, user_service
from . import current_player_id

router = APIRouter(prefix="/users", tags=["Joueurs"])


@router.post("", response_model=UserSession, status_code=201)
async def create_user(payload: UserCreate):
    """Cree un profil joueur et retourne son jeton de session."""
    user, token = await user_service.create_user(payload.username, payload.avatar)
    return UserSession(user=user, session_token=token)


@router.get("/me", response_model=UserPublic)
async def get_me(player_id: str = Depends(current_player_id)):
    """Profil du joueur courant, identifie par son jeton de session."""
    user = await user_service.get_user(player_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Joueur introuvable.")
    return user


@router.patch("/me", response_model=UserPublic)
async def update_me(payload: UserCreate, player_id: str = Depends(current_player_id)):
    """Change le pseudo ou l'avatar du joueur courant."""
    user = await user_service.update_profile(player_id, payload.username, payload.avatar)
    if user is None:
        raise HTTPException(status_code=404, detail="Joueur introuvable.")
    return user


@router.get("/{user_id}", response_model=UserPublic)
async def get_user(user_id: str):
    """Profil public d'un joueur."""
    user = await user_service.get_user(user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Joueur introuvable.")
    return user


@router.get("/{user_id}/history", response_model=list[HistoryEntry])
async def get_history(user_id: str, limit: int = Query(default=20, ge=1, le=50)):
    """Historique des dernieres parties (Redis LIST)."""
    if await user_service.get_user(user_id) is None:
        raise HTTPException(status_code=404, detail="Joueur introuvable.")
    return await score_service.get_history(user_id, limit)
