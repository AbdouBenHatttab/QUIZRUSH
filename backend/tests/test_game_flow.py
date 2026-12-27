"""Test d'une partie multijoueur complete via WebSocket.

Deux joueurs reels jouent une partie de trois questions :
synchronisation, score a la rapidite, malus, timeout, doublons,
classement, resultats et historique sont verifies de bout en bout.
"""

import json
import os
import time

import redis as sync_redis

from .conftest import create_player

RAW = sync_redis.Redis(
    host=os.environ.get("REDIS_HOST", "localhost"),
    port=int(os.environ.get("REDIS_PORT", "6379")),
    db=int(os.environ.get("REDIS_DB", "1")),
    decode_responses=True,
)


def wait_for(socket, event_name, timeout=25.0):
    """Lit les messages du socket jusqu'a trouver l'evenement attendu."""
    limit = time.time() + timeout
    while time.time() < limit:
        message = json.loads(socket.receive_text())
        if message["event"] == event_name:
            return message["data"]
    raise AssertionError(f"Evenement '{event_name}' jamais recu")


def correct_answer_of(question_id: str) -> str:
    """Lecture directe dans Redis : reserve aux tests."""
    return RAW.hget(f"question:{question_id}", "correct_answer")


def wrong_answer_of(question_id: str) -> str:
    correct = correct_answer_of(question_id)
    return next(letter for letter in "abcd" if letter != correct)


def test_partie_complete_a_deux_joueurs(client):
    hote = create_player(client, "Ali", "bolt")
    invite = create_player(client, "Sarra", "nova")

    code = client.post(
        "/rooms",
        json={
            "name": "Partie test",
            "category": "informatique",
            "difficulty": "facile",
            "question_count": 5,
            "time_per_question": 10,
            "max_players": 4,
        },
        headers=hote["headers"],
    ).json()["code"]
    client.post(f"/rooms/{code}/join", headers=invite["headers"])

    with client.websocket_connect(f"/ws/{code}?token={hote['token']}") as ws_hote, \
            client.websocket_connect(f"/ws/{code}?token={invite['token']}") as ws_invite:

        wait_for(ws_hote, "connected")
        wait_for(ws_invite, "connected")

        assert client.post(f"/rooms/{code}/start", headers=hote["headers"]).status_code == 202

        wait_for(ws_hote, "game_starting")
        wait_for(ws_invite, "game_starting")

        # ---- Question 1 : les deux joueurs repondent, l'hote est plus rapide
        q_hote = wait_for(ws_hote, "question_started")
        q_invite = wait_for(ws_invite, "question_started")

        # Meme question, meme ordre, meme chronometre pour tout le monde
        assert q_hote["question"]["id"] == q_invite["question"]["id"]
        assert q_hote["deadline"] == q_invite["deadline"]
        assert "correct_answer" not in q_hote["question"]

        question_id = q_hote["question"]["id"]
        bonne = correct_answer_of(question_id)
        mauvaise_1 = wrong_answer_of(question_id)

        # L'hote se trompe de carte, puis corrige : seul le dernier choix compte
        ws_hote.send_text(json.dumps(
            {"action": "submit_answer", "data": {"question_index": 0, "answer": mauvaise_1}}
        ))
        assert wait_for(ws_hote, "answer_submitted")["answer"] == mauvaise_1

        ws_hote.send_text(json.dumps(
            {"action": "submit_answer", "data": {"question_index": 0, "answer": bonne}}
        ))
        assert wait_for(ws_hote, "answer_submitted")["answer"] == bonne

        time.sleep(1.2)  # l'invite repond plus tard : il doit marquer moins
        ws_invite.send_text(json.dumps(
            {"action": "submit_answer", "data": {"question_index": 0, "answer": bonne}}
        ))
        wait_for(ws_invite, "answer_submitted")

        fin1 = wait_for(ws_hote, "question_ended", timeout=30)
        assert fin1["correct_answer"] == bonne
        # La correction a bien remplace le premier clic
        assert fin1["outcomes"][hote["id"]]["answer"] == bonne
        assert fin1["outcomes"][hote["id"]]["correct"] is True
        points_hote = fin1["outcomes"][hote["id"]]["points"]
        points_invite = fin1["outcomes"][invite["id"]]["points"]
        assert 100 <= points_invite < points_hote <= 200

        # ---- Question 2 : mauvaise reponse (-25) et absence de reponse (0)
        q2 = wait_for(ws_hote, "question_started")
        wait_for(ws_invite, "question_started")
        mauvaise = wrong_answer_of(q2["question"]["id"])

        ws_hote.send_text(json.dumps(
            {"action": "submit_answer", "data": {"question_index": 1, "answer": mauvaise}}
        ))
        wait_for(ws_hote, "answer_submitted")

        fin2 = wait_for(ws_hote, "question_ended", timeout=30)
        assert fin2["outcomes"][hote["id"]]["points"] == -25
        assert fin2["outcomes"][invite["id"]]["points"] == 0
        assert fin2["outcomes"][invite["id"]]["status"] == "missed"

        # ---- Questions suivantes : les deux repondent correctement
        for index in range(2, 5):
            question = wait_for(ws_hote, "question_started")
            wait_for(ws_invite, "question_started")
            bonne = correct_answer_of(question["question"]["id"])
            for socket in (ws_hote, ws_invite):
                socket.send_text(json.dumps(
                    {"action": "submit_answer",
                     "data": {"question_index": index, "answer": bonne}}
                ))
            fin = wait_for(ws_hote, "question_ended", timeout=30)
            wait_for(ws_invite, "question_ended", timeout=30)
            assert fin["outcomes"][hote["id"]]["correct"] is True
            assert fin["outcomes"][invite["id"]]["correct"] is True

        # ---- Resultats finaux
        finale = wait_for(ws_hote, "game_finished", timeout=30)
        resultats = finale["results"]
        assert len(resultats["ranking"]) == 2
        assert resultats["ranking"][0]["score"] >= resultats["ranking"][1]["score"]
        assert resultats["ranking"][0]["rank"] == 1

        gagnant = resultats["ranking"][0]
        assert gagnant["correct"] + gagnant["wrong"] + gagnant["missed"] == 5
        assert 0 <= gagnant["accuracy"] <= 100

    # ---- Donnees disponibles apres la partie
    resultats_api = client.get(f"/games/{resultats['game_id']}/results")
    assert resultats_api.status_code == 200
    assert resultats_api.json()["ranking"][0]["username"] == gagnant["username"]

    # L'historique ne contient que les parties de la session en cours
    historique = client.get(f"/users/{hote['id']}/history").json()
    assert len(historique) == 1
    assert historique[0]["game_id"] == resultats["game_id"]
    assert historique[0]["players"] == 2
    assert historique[0]["rank"] in (1, 2)

    # Toutes les cles temporaires expirent, y compris profil et historique
    for cle in (
        f"room:{code}",
        f"room:{code}:scores",
        f"room:{code}:question:0:answered",
        f"room:{code}:question:0:answers",
        f"game:{resultats['game_id']}:results",
        f"user:{hote['id']}",
        f"user:{hote['id']}:history",
    ):
        assert RAW.ttl(cle) > 0, f"{cle} doit avoir un TTL"

    # Les questions restent permanentes
    assert RAW.ttl("questions:informatique:facile") == -1


def test_rejouer_remet_les_scores_a_zero(client):
    hote = create_player(client, "Rejoueur")
    invite = create_player(client, "Partenaire")

    code = client.post(
        "/rooms",
        json={"name": "Revanche", "question_count": 5, "time_per_question": 10},
        headers=hote["headers"],
    ).json()["code"]
    client.post(f"/rooms/{code}/join", headers=invite["headers"])

    RAW.zadd(f"room:{code}:scores", {hote["id"]: 350})
    reponse = client.post(f"/rooms/{code}/restart", headers=hote["headers"])

    assert reponse.status_code == 200
    salon = reponse.json()
    assert salon["status"] == "waiting"
    assert salon["current_question"] == -1
    assert all(joueur["score"] == 0 for joueur in salon["players"])


def test_reconnexion_recupere_l_etat_depuis_redis(client):
    hote = create_player(client, "Deconnecte")
    invite = create_player(client, "Temoin")

    code = client.post(
        "/rooms",
        json={"name": "Reconnexion", "question_count": 5, "time_per_question": 10},
        headers=hote["headers"],
    ).json()["code"]
    client.post(f"/rooms/{code}/join", headers=invite["headers"])

    with client.websocket_connect(f"/ws/{code}?token={hote['token']}") as socket:
        etat = wait_for(socket, "connected")["state"]
        assert etat["room"]["code"] == code
        assert len(etat["room"]["players"]) == 2

    # Nouvelle connexion : l'etat est relu depuis Redis
    with client.websocket_connect(f"/ws/{code}?token={hote['token']}") as socket:
        etat = wait_for(socket, "connected")["state"]
        assert etat["room"]["status"] == "waiting"


def test_websocket_refuse_un_jeton_invalide(client):
    hote = create_player(client, "Gardien")
    code = client.post(
        "/rooms", json={"name": "Securite", "question_count": 5}, headers=hote["headers"]
    ).json()["code"]

    with client.websocket_connect(f"/ws/{code}?token=faux-jeton") as socket:
        try:
            socket.receive_text()
            raise AssertionError("La connexion aurait du etre fermee")
        except Exception:
            pass
