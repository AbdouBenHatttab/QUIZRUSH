"""Tests de l'expiration automatique (TTL) des donnees temporaires.

Les tests utilisent un SESSION_TTL raccourci (voir conftest.py) pour
verifier le comportement sans attendre une heure.
"""

import os

import redis as sync_redis

from .conftest import TEST_SESSION_TTL, create_player

RAW = sync_redis.Redis(
    host=os.environ.get("REDIS_HOST", "localhost"),
    port=int(os.environ.get("REDIS_PORT", "6379")),
    db=int(os.environ.get("REDIS_DB", "1")),
    decode_responses=True,
)


def test_le_profil_et_la_session_expirent(client):
    joueur = create_player(client, "Ephemere")

    ttl_profil = RAW.ttl(f"user:{joueur['id']}")
    assert 0 < ttl_profil <= TEST_SESSION_TTL

    sessions = [k for k in RAW.scan_iter("session:*") if RAW.get(k) == joueur["id"]]
    assert sessions, "la session doit exister"
    assert 0 < RAW.ttl(sessions[0]) <= TEST_SESSION_TTL


def test_toutes_les_cles_du_salon_ont_un_ttl(client):
    hote = create_player(client, "HoteTTL")
    invite = create_player(client, "InviteTTL")

    code = client.post(
        "/rooms",
        json={"name": "Salon TTL", "question_count": 5, "time_per_question": 10},
        headers=hote["headers"],
    ).json()["code"]
    client.post(f"/rooms/{code}/join", headers=invite["headers"])

    for cle in (f"room:{code}", f"room:{code}:players", f"room:{code}:scores"):
        ttl = RAW.ttl(cle)
        assert 0 < ttl <= TEST_SESSION_TTL, f"{cle} doit expirer (ttl={ttl})"


def test_les_questions_restent_permanentes(client):
    """Les questions et leurs index ne doivent jamais expirer."""
    client.get("/categories")

    assert RAW.ttl("question:informatique-facile-01") == -1
    assert RAW.ttl("questions:informatique:facile") == -1
    assert RAW.scard("questions:informatique:facile") == 15


def test_l_activite_du_joueur_repousse_l_expiration(client):
    joueur = create_player(client, "Actif")
    cle = f"user:{joueur['id']}"

    # On rapproche artificiellement l'expiration
    RAW.expire(cle, 5)
    assert RAW.ttl(cle) <= 5

    # Une requete authentifiee doit remettre le TTL au maximum
    assert client.get("/users/me", headers=joueur["headers"]).status_code == 200
    assert RAW.ttl(cle) > 5


def test_session_expiree_renvoie_401(client):
    joueur = create_player(client, "Expire")

    # On simule la fin de la session : le profil a disparu
    RAW.delete(f"user:{joueur['id']}")

    reponse = client.post(
        "/rooms", json={"name": "Trop tard", "question_count": 5}, headers=joueur["headers"]
    )
    assert reponse.status_code == 401
    assert "expir" in reponse.json()["detail"].lower()


def test_un_salon_expire_ne_peut_plus_etre_rejoint(client):
    hote = create_player(client, "HoteParti")
    retardataire = create_player(client, "Retardataire")

    code = client.post(
        "/rooms", json={"name": "Salon perdu", "question_count": 5}, headers=hote["headers"]
    ).json()["code"]

    # Expiration du salon (comme apres une heure sans activite)
    RAW.delete(f"room:{code}", f"room:{code}:players", f"room:{code}:scores")

    reponse = client.post(f"/rooms/{code}/join", headers=retardataire["headers"])
    assert reponse.status_code == 404


def test_le_classement_global_n_existe_plus(client):
    """Aucun cumul entre les parties ne doit subsister."""
    assert client.get("/leaderboard").status_code == 404
    assert not RAW.exists("leaderboard:global")
