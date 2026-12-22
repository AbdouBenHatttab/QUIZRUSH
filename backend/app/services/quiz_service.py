"""Acces aux questions stockees dans Redis (HASH + SET d'index)."""

import random

from ..redis_client import Keys, get_redis

# Les sept categories du quiz. "all" n'est pas une vraie categorie :
# c'est un melange de toutes les autres.
CATEGORIES = [
    {"id": "culture", "label": "Culture generale"},
    {"id": "informatique", "label": "Informatique"},
    {"id": "sciences", "label": "Sciences"},
    {"id": "geographie", "label": "Geographie"},
    {"id": "histoire", "label": "Histoire"},
    {"id": "sport", "label": "Sport"},
    {"id": "cinema", "label": "Cinema"},
]

CATEGORY_IDS = [category["id"] for category in CATEGORIES]
CATEGORY_LABELS = {category["id"]: category["label"] for category in CATEGORIES}
CATEGORY_LABELS["all"] = "Toutes les categories"

DIFFICULTIES = ["facile", "moyen", "difficile"]


async def count_questions(category: str, difficulty: str) -> int:
    """SCARD : nombre de questions disponibles pour une categorie/difficulte."""
    return await get_redis().scard(Keys.question_index(category, difficulty))


async def count_available(category: str, difficulty: str) -> int:
    """Nombre de questions jouables, en tenant compte de la categorie 'all'."""
    if category != "all":
        return await count_questions(category, difficulty)

    redis = get_redis()
    pipe = redis.pipeline()
    for single in CATEGORY_IDS:
        pipe.scard(Keys.question_index(single, difficulty))
    return sum(await pipe.execute())


async def list_categories() -> list[dict]:
    """Retourne les categories avec le nombre reel de questions en base."""
    redis = get_redis()
    pipe = redis.pipeline()
    for category in CATEGORY_IDS:
        for difficulty in DIFFICULTIES:
            pipe.scard(Keys.question_index(category, difficulty))
    counts = await pipe.execute()

    result = []
    cursor = 0
    total = 0
    for category in CATEGORIES:
        category_total = sum(counts[cursor : cursor + len(DIFFICULTIES)])
        cursor += len(DIFFICULTIES)
        total += category_total
        result.append({**category, "question_count": category_total})

    result.append({"id": "all", "label": "Toutes les categories", "question_count": total})
    return result


async def pick_question_ids(category: str, difficulty: str, count: int) -> list[str]:
    """Tire au sort des identifiants de questions uniques.

    SRANDMEMBER avec un nombre positif garantit des membres distincts.
    Pour "all" on repartit le tirage sur les sept categories.
    """
    redis = get_redis()

    if category == "all":
        pipe = redis.pipeline()
        for single in CATEGORY_IDS:
            pipe.srandmember(Keys.question_index(single, difficulty), count)
        groups = await pipe.execute()
        pool: list[str] = []
        for group in groups:
            pool.extend(group or [])
        random.shuffle(pool)
        return pool[:count]

    ids = await redis.srandmember(Keys.question_index(category, difficulty), count)
    return list(ids or [])


async def get_question(question_id: str) -> dict | None:
    """HGETALL sur question:{id}. Contient la bonne reponse : usage interne."""
    data = await get_redis().hgetall(Keys.question(question_id))
    return data or None


async def get_questions(question_ids: list[str]) -> list[dict]:
    """Lit plusieurs questions en un seul pipeline."""
    if not question_ids:
        return []
    redis = get_redis()
    pipe = redis.pipeline()
    for question_id in question_ids:
        pipe.hgetall(Keys.question(question_id))
    return [data for data in await pipe.execute() if data]


def to_public(question: dict, question_id: str, index: int, total: int) -> dict:
    """Prepare la question pour le frontend, sans la bonne reponse."""
    return {
        "id": question_id,
        "index": index,
        "total": total,
        "text": question["text"],
        "options": {
            "a": question["option_a"],
            "b": question["option_b"],
            "c": question["option_c"],
            "d": question["option_d"],
        },
        "category": question.get("category", ""),
        "category_label": CATEGORY_LABELS.get(question.get("category", ""), ""),
        "difficulty": question.get("difficulty", ""),
    }
