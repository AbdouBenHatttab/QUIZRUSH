"""Routes liees aux resultats des parties.

Il n'existe plus de classement global : chaque partie a son propre
classement, independant des parties precedentes.
"""

from fastapi import APIRouter, HTTPException

from ..schemas import GameResults
from ..services import score_service

router = APIRouter(tags=["Resultats"])


@router.get("/games/{game_id}/results", response_model=GameResults)
async def get_game_results(game_id: str):
    """Resultats finaux d'une partie terminee (disponibles pendant 1 heure)."""
    results = await score_service.get_results(game_id)
    if results is None:
        raise HTTPException(status_code=404, detail="Resultats introuvables ou expires.")
    return results
