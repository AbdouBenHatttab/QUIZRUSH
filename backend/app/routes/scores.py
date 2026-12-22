"""Routes liees aux classements et aux resultats de parties."""

from fastapi import APIRouter, HTTPException, Query

from ..schemas import GameResults, ScoreEntry
from ..services import score_service

router = APIRouter(tags=["Classements"])


@router.get("/leaderboard", response_model=list[ScoreEntry])
async def get_leaderboard(limit: int = Query(default=50, ge=1, le=100)):
    """Classement global persistant (Redis Sorted Set)."""
    return await score_service.global_leaderboard(limit)


@router.get("/leaderboard/{player_id}/rank")
async def get_player_rank(player_id: str):
    """Position d'un joueur dans le classement global (ZREVRANK)."""
    rank = await score_service.global_rank(player_id)
    if rank is None:
        raise HTTPException(status_code=404, detail="Joueur absent du classement.")
    return {"player_id": player_id, "rank": rank}


@router.get("/games/{game_id}/results", response_model=GameResults)
async def get_game_results(game_id: str):
    """Resultats finaux d'une partie terminee."""
    results = await score_service.get_results(game_id)
    if results is None:
        raise HTTPException(status_code=404, detail="Resultats introuvables.")
    return results
