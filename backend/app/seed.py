"""Import des questions depuis questions.json vers Redis.

Le script est idempotent : il calcule une empreinte du fichier et ne
reimporte les donnees que si le fichier a change. Le JSON ne sert qu'a
l'initialisation, le jeu lit ensuite toujours Redis.
"""

import asyncio
import hashlib
import json
from pathlib import Path

from .redis_client import Keys, get_redis
from .services.quiz_service import CATEGORY_IDS, DIFFICULTIES

DATA_FILE = Path(__file__).parent / "data" / "questions.json"
REQUIRED_FIELDS = {"id", "category", "difficulty", "text", "options", "correct_answer"}


def load_questions() -> list[dict]:
    """Lit le fichier JSON et verifie que chaque question est valide."""
    with DATA_FILE.open(encoding="utf-8") as stream:
        questions = json.load(stream)

    seen_ids: set[str] = set()
    seen_texts: set[str] = set()

    for question in questions:
        missing = REQUIRED_FIELDS - question.keys()
        if missing:
            raise ValueError(f"Question {question.get('id')} : champs manquants {missing}")
        if question["id"] in seen_ids:
            raise ValueError(f"Identifiant de question en double : {question['id']}")
        if question["text"].strip().lower() in seen_texts:
            raise ValueError(f"Question en double : {question['text']}")
        if question["category"] not in CATEGORY_IDS:
            raise ValueError(f"Categorie inconnue : {question['category']}")
        if question["difficulty"] not in DIFFICULTIES:
            raise ValueError(f"Difficulte inconnue : {question['difficulty']}")
        if set(question["options"].keys()) != {"a", "b", "c", "d"}:
            raise ValueError(f"Question {question['id']} : il faut exactement 4 options")
        if question["correct_answer"] not in ("a", "b", "c", "d"):
            raise ValueError(f"Question {question['id']} : bonne reponse invalide")

        seen_ids.add(question["id"])
        seen_texts.add(question["text"].strip().lower())

    return questions


def summarize(questions: list[dict]) -> dict[str, int]:
    """Compte les questions par categorie et difficulte."""
    summary: dict[str, int] = {}
    for question in questions:
        key = f"{question['category']}:{question['difficulty']}"
        summary[key] = summary.get(key, 0) + 1
    return summary


def fingerprint(questions: list[dict]) -> str:
    """Empreinte du jeu de donnees, utilisee pour l'idempotence."""
    payload = json.dumps(questions, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


async def seed(force: bool = False) -> dict:
    """Importe les questions dans Redis si necessaire."""
    redis = get_redis()
    questions = load_questions()
    version = fingerprint(questions)

    stored_version = await redis.get(Keys.seed_version())
    if stored_version == version and not force:
        return {"imported": 0, "skipped": len(questions), "version": version}

    # On repart d'index propres pour eviter de garder d'anciennes questions
    pipe = redis.pipeline()
    for category in CATEGORY_IDS:
        for difficulty in DIFFICULTIES:
            pipe.delete(Keys.question_index(category, difficulty))
    await pipe.execute()

    pipe = redis.pipeline()
    for question in questions:
        options = question["options"]
        pipe.hset(
            Keys.question(question["id"]),
            mapping={
                "text": question["text"],
                "option_a": options["a"],
                "option_b": options["b"],
                "option_c": options["c"],
                "option_d": options["d"],
                "correct_answer": question["correct_answer"],
                "category": question["category"],
                "difficulty": question["difficulty"],
            },
        )
        pipe.sadd(
            Keys.question_index(question["category"], question["difficulty"]),
            question["id"],
        )
    await pipe.execute()
    await redis.set(Keys.seed_version(), version)

    return {"imported": len(questions), "skipped": 0, "version": version}


async def main() -> None:
    questions = load_questions()
    summary = summarize(questions)
    result = await seed(force=True)

    print(f"Questions validees : {len(questions)}")
    for key in sorted(summary):
        print(f"  {key:<24} {summary[key]}")
    print(f"Importees dans Redis : {result['imported']}")


if __name__ == "__main__":
    asyncio.run(main())
