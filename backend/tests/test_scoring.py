"""Tests de la formule de score (fonction pure, sans Redis)."""

from app.services.score_service import compute_points


def test_reponse_instantanee_donne_le_maximum():
    assert compute_points(True, elapsed=0.0, total_time=15) == 200


def test_bonus_de_rapidite_decroissant():
    # Exemples de l'enonce avec un chronometre de 15 secondes
    assert compute_points(True, 3, 15) == 180
    assert compute_points(True, 5, 15) == 167
    assert compute_points(True, 8, 15) == 147
    assert compute_points(True, 10, 15) == 133
    assert compute_points(True, 14, 15) == 107


def test_reponse_juste_au_dernier_moment_vaut_100():
    assert compute_points(True, 15, 15) == 100


def test_mauvaise_reponse_retire_25_points():
    assert compute_points(False, 2, 15) == -25
    assert compute_points(False, 14, 15) == -25


def test_plus_on_est_rapide_plus_on_marque():
    rapide = compute_points(True, 2, 20)
    lent = compute_points(True, 12, 20)
    assert rapide > lent
