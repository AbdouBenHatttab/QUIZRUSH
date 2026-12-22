"""Routes liees aux categories de questions."""

from fastapi import APIRouter

from ..schemas import CategoryInfo
from ..services import quiz_service

router = APIRouter(tags=["Questions"])


@router.get("/categories", response_model=list[CategoryInfo])
async def list_categories():
    """Categories disponibles avec le nombre reel de questions en base."""
    return await quiz_service.list_categories()


@router.get("/categories/{category}/count")
async def count_questions(category: str, difficulty: str = "moyen"):
    """Nombre de questions pour une categorie et une difficulte donnees."""
    total = await quiz_service.count_available(category, difficulty)
    return {"category": category, "difficulty": difficulty, "count": total}
