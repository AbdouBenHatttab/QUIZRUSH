"""Tests de la base de questions (validation du fichier JSON)."""

import collections

from app.seed import load_questions, summarize
from app.services.quiz_service import CATEGORY_IDS, DIFFICULTIES


def test_le_fichier_contient_au_moins_315_questions():
    assert len(load_questions()) >= 315


def test_quinze_questions_par_categorie_et_difficulte():
    summary = summarize(load_questions())
    for category in CATEGORY_IDS:
        for difficulty in DIFFICULTIES:
            assert summary.get(f"{category}:{difficulty}", 0) >= 15


def test_identifiants_et_textes_uniques():
    # load_questions leve une exception en cas de doublon
    questions = load_questions()
    assert len({q["id"] for q in questions}) == len(questions)
    assert len({q["text"].strip().lower() for q in questions}) == len(questions)


def test_quatre_options_distinctes_par_question():
    for question in load_questions():
        options = question["options"]
        assert set(options) == {"a", "b", "c", "d"}
        assert len({value.strip().lower() for value in options.values()}) == 4


def test_bonnes_reponses_bien_reparties():
    counts = collections.Counter(q["correct_answer"] for q in load_questions())
    total = sum(counts.values())
    for letter in ("a", "b", "c", "d"):
        part = counts[letter] / total
        # Chaque lettre doit representer entre 20 % et 30 % des reponses
        assert 0.20 <= part <= 0.30, f"{letter} = {part:.2%}"
