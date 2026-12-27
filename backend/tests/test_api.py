"""Tests des routes REST (necessitent une instance Redis accessible)."""

from .conftest import create_player


def test_health_repond_et_redis_est_joignable(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "redis": True}


def test_creation_de_profil_joueur(client):
    player = create_player(client, "Amine")
    profile = client.get(f"/users/{player['id']}").json()
    assert profile["username"] == "Amine"
    assert profile["avatar"] == "bolt"
    # Le profil est volontairement minimal : aucune statistique permanente
    assert "games_played" not in profile
    assert "total_score" not in profile


def test_pseudo_trop_court_est_refuse(client):
    response = client.post("/users", json={"username": "A", "avatar": "bolt"})
    assert response.status_code == 422


def test_session_invalide_refusee(client):
    response = client.post(
        "/rooms",
        json={"name": "Test", "category": "all", "difficulty": "moyen"},
        headers={"X-Session-Token": "jeton-bidon"},
    )
    assert response.status_code == 401


def test_categories_exposent_le_nombre_reel_de_questions(client):
    categories = client.get("/categories").json()
    identifiants = {c["id"] for c in categories}
    assert "all" in identifiants and "informatique" in identifiants
    total = next(c for c in categories if c["id"] == "all")
    assert total["question_count"] >= 315


def test_creation_et_adhesion_a_un_salon(client):
    hote = create_player(client, "Hote")
    invite = create_player(client, "Invite")

    room = client.post(
        "/rooms",
        json={
            "name": "Salon test",
            "category": "informatique",
            "difficulty": "facile",
            "question_count": 5,
            "time_per_question": 10,
            "max_players": 2,
        },
        headers=hote["headers"],
    ).json()

    code = room["code"]
    assert len(code) == 6
    assert room["host_id"] == hote["id"]
    assert len(room["players"]) == 1

    joined = client.post(f"/rooms/{code}/join", headers=invite["headers"])
    assert joined.status_code == 200
    assert len(joined.json()["players"]) == 2


def test_salon_complet_refuse_un_joueur_supplementaire(client):
    hote = create_player(client, "HoteFull")
    invite = create_player(client, "InviteFull")
    tardif = create_player(client, "Tardif")

    code = client.post(
        "/rooms",
        json={"name": "Complet", "max_players": 2, "question_count": 5},
        headers=hote["headers"],
    ).json()["code"]

    assert client.post(f"/rooms/{code}/join", headers=invite["headers"]).status_code == 200
    refus = client.post(f"/rooms/{code}/join", headers=tardif["headers"])
    assert refus.status_code == 409
    assert "complet" in refus.json()["detail"].lower()


def test_code_de_salon_inconnu(client):
    joueur = create_player(client, "Perdu")
    response = client.post("/rooms/ZZZZZZ/join", headers=joueur["headers"])
    assert response.status_code == 404


def test_seul_l_hote_peut_lancer_la_partie(client):
    hote = create_player(client, "HoteStart")
    invite = create_player(client, "InviteStart")

    code = client.post(
        "/rooms",
        json={"name": "Depart", "max_players": 4, "question_count": 5},
        headers=hote["headers"],
    ).json()["code"]
    client.post(f"/rooms/{code}/join", headers=invite["headers"])

    refus = client.post(f"/rooms/{code}/start", headers=invite["headers"])
    assert refus.status_code == 403


def test_une_partie_seul_est_refusee(client):
    hote = create_player(client, "Solitaire")
    code = client.post(
        "/rooms", json={"name": "Solo", "question_count": 5}, headers=hote["headers"]
    ).json()["code"]

    refus = client.post(f"/rooms/{code}/start", headers=hote["headers"])
    assert refus.status_code == 409


def test_l_hote_peut_exclure_un_joueur(client):
    hote = create_player(client, "HoteKick")
    invite = create_player(client, "InviteKick")

    code = client.post(
        "/rooms", json={"name": "Kick", "question_count": 5}, headers=hote["headers"]
    ).json()["code"]
    client.post(f"/rooms/{code}/join", headers=invite["headers"])

    response = client.post(
        f"/rooms/{code}/kick",
        json={"player_id": invite["id"]},
        headers=hote["headers"],
    )
    assert response.status_code == 200
    assert len(response.json()["players"]) == 1


def test_deux_salons_restent_independants(client):
    a1 = create_player(client, "SalonA1")
    a2 = create_player(client, "SalonA2")
    b1 = create_player(client, "SalonB1")

    code_a = client.post(
        "/rooms", json={"name": "Salon A", "question_count": 5}, headers=a1["headers"]
    ).json()["code"]
    code_b = client.post(
        "/rooms", json={"name": "Salon B", "question_count": 5}, headers=b1["headers"]
    ).json()["code"]

    assert code_a != code_b
    client.post(f"/rooms/{code_a}/join", headers=a2["headers"])

    salon_a = client.get(f"/rooms/{code_a}").json()
    salon_b = client.get(f"/rooms/{code_b}").json()
    assert len(salon_a["players"]) == 2
    assert len(salon_b["players"]) == 1
    assert salon_a["name"] == "Salon A"
    assert salon_b["name"] == "Salon B"


def test_quitter_un_salon_transfere_le_role_d_hote(client):
    hote = create_player(client, "HoteParti")
    invite = create_player(client, "NouvelHote")

    code = client.post(
        "/rooms", json={"name": "Transfert", "question_count": 5}, headers=hote["headers"]
    ).json()["code"]
    client.post(f"/rooms/{code}/join", headers=invite["headers"])
    client.post(f"/rooms/{code}/leave", headers=hote["headers"])

    salon = client.get(f"/rooms/{code}").json()
    assert salon["host_id"] == invite["id"]


def test_chaque_salon_a_son_propre_classement(client):
    """Le classement est propre a la partie : aucun cumul entre salons."""
    a1 = create_player(client, "ScoreA1")
    a2 = create_player(client, "ScoreA2")
    b1 = create_player(client, "ScoreB1")

    code_a = client.post(
        "/rooms", json={"name": "Salon A", "question_count": 5}, headers=a1["headers"]
    ).json()["code"]
    client.post(f"/rooms/{code_a}/join", headers=a2["headers"])
    code_b = client.post(
        "/rooms", json={"name": "Salon B", "question_count": 5}, headers=b1["headers"]
    ).json()["code"]

    scores_a = client.get(f"/rooms/{code_a}/scores").json()
    scores_b = client.get(f"/rooms/{code_b}/scores").json()

    assert {entry["username"] for entry in scores_a} == {"ScoreA1", "ScoreA2"}
    assert {entry["username"] for entry in scores_b} == {"ScoreB1"}
    # Toute nouvelle partie demarre a zero
    assert all(entry["score"] == 0 for entry in scores_a + scores_b)
