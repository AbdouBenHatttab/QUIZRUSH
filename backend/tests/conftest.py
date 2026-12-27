"""Configuration des tests.

Les tests s'executent sur une vraie instance Redis (base 1, separee de la
base de production) : c'est le seul moyen de verifier reellement les
scripts Lua, les TTL et les Sorted Sets.
"""

import os

# Les variables d'environnement doivent etre posees avant l'import de l'app
os.environ.setdefault("REDIS_HOST", "localhost")
os.environ.setdefault("REDIS_DB", "1")
os.environ.setdefault("REVEAL_DURATION", "0.3")
os.environ.setdefault("COUNTDOWN_SECONDS", "1")
os.environ.setdefault("AUTO_SEED", "true")
# TTL raccourci : on verifie l'expiration sans attendre une heure.
# En production SESSION_TTL vaut 3600 (voir app/config.py).
os.environ.setdefault("SESSION_TTL", "60")
TEST_SESSION_TTL = int(os.environ["SESSION_TTL"])

import pytest
from starlette.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client():
    """Client de test : demarre l'application (import des questions inclus)."""
    import redis

    raw = redis.Redis(
        host=os.environ["REDIS_HOST"],
        port=int(os.environ.get("REDIS_PORT", "6379")),
        db=int(os.environ["REDIS_DB"]),
    )
    raw.flushdb()

    with TestClient(app) as test_client:
        yield test_client

    raw.flushdb()
    raw.close()


def create_player(client, username: str, avatar: str = "bolt") -> dict:
    """Cree un joueur et retourne son profil + son jeton."""
    response = client.post("/users", json={"username": username, "avatar": avatar})
    assert response.status_code == 201
    payload = response.json()
    return {
        "id": payload["user"]["id"],
        "username": payload["user"]["username"],
        "token": payload["session_token"],
        "headers": {"X-Session-Token": payload["session_token"]},
    }
