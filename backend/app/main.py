"""Application FastAPI QuizRush."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .redis_client import close_redis, ping
from .routes import questions, rooms, scores, users, websocket
from .seed import seed
from .services import maintenance
from .services.timer_service import stop_all
from .services.websocket_manager import manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Demarrage : import des questions + ecoute des evenements Redis."""
    if settings.auto_seed:
        result = await seed()
        print(f"[seed] questions importees={result['imported']} ignorees={result['skipped']}")
    # Remet en conformite une base creee par une version precedente
    cleaned = await maintenance.normalize()
    print(f"[maintenance] {cleaned}")
    await manager.start_listener()
    yield
    stop_all()
    await manager.stop_listener()
    await close_redis()


app = FastAPI(
    title="QuizRush API",
    description="Quiz multijoueur en temps reel base uniquement sur Redis.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router)
app.include_router(rooms.router)
app.include_router(questions.router)
app.include_router(scores.router)
app.include_router(websocket.router)


@app.get("/health", tags=["Systeme"])
async def health():
    """Verifie que l'API et Redis repondent."""
    try:
        alive = await ping()
    except Exception as error:
        return {"status": "degraded", "redis": False, "detail": str(error)}
    return {"status": "ok", "redis": bool(alive)}
