"""Modeles Pydantic utilises pour valider les requetes et les reponses."""

from typing import Literal

from pydantic import BaseModel, Field

Difficulty = Literal["facile", "moyen", "difficile"]
AnswerLetter = Literal["a", "b", "c", "d"]


# --------------------------------------------------------------------------
# Joueurs
# --------------------------------------------------------------------------
class UserCreate(BaseModel):
    username: str = Field(min_length=2, max_length=18)
    avatar: str = Field(default="bolt", max_length=24)


class UserPublic(BaseModel):
    id: str
    username: str
    avatar: str
    games_played: int = 0
    total_score: int = 0
    victories: int = 0
    created_at: float = 0.0


class UserSession(BaseModel):
    """Retourne a la creation du profil : contient le jeton prive de session."""

    user: UserPublic
    session_token: str


# --------------------------------------------------------------------------
# Salons
# --------------------------------------------------------------------------
class RoomCreate(BaseModel):
    name: str = Field(min_length=2, max_length=32)
    category: str = Field(default="all", max_length=24)
    difficulty: Difficulty = "moyen"
    question_count: int = Field(default=10, ge=5, le=15)
    time_per_question: int = Field(default=15, ge=10, le=30)
    max_players: int = Field(default=4, ge=2, le=8)


class RoomPlayer(BaseModel):
    id: str
    username: str
    avatar: str
    is_host: bool = False
    connected: bool = False
    score: int = 0


class RoomPublic(BaseModel):
    code: str
    name: str
    host_id: str
    category: str
    difficulty: Difficulty
    max_players: int
    question_count: int
    time_per_question: int
    current_question: int
    status: str
    created_at: float
    game_id: str
    players: list[RoomPlayer] = []


class KickRequest(BaseModel):
    player_id: str


# --------------------------------------------------------------------------
# Questions et reponses
# --------------------------------------------------------------------------
class QuestionPublic(BaseModel):
    """Question envoyee aux joueurs : elle ne contient jamais la bonne reponse."""

    id: str
    index: int
    total: int
    text: str
    options: dict[str, str]
    category: str
    difficulty: str


class AnswerSubmit(BaseModel):
    question_index: int
    answer: AnswerLetter


class AnswerResult(BaseModel):
    accepted: bool
    message: str = ""


# --------------------------------------------------------------------------
# Scores
# --------------------------------------------------------------------------
class ScoreEntry(BaseModel):
    rank: int
    player_id: str
    username: str
    avatar: str
    score: int
    games_played: int = 0
    victories: int = 0


class GameResultEntry(BaseModel):
    rank: int
    player_id: str
    username: str
    avatar: str
    score: int
    correct: int
    wrong: int
    missed: int
    accuracy: float
    average_time: float


class GameResults(BaseModel):
    game_id: str
    room_code: str
    room_name: str
    category: str
    difficulty: str
    question_count: int
    finished_at: float
    ranking: list[GameResultEntry]


class HistoryEntry(BaseModel):
    game_id: str
    played_at: float
    category: str
    difficulty: str
    score: int
    rank: int
    players: int
    correct: int
    wrong: int
    missed: int
    accuracy: float
    average_time: float


class CategoryInfo(BaseModel):
    id: str
    label: str
    question_count: int
