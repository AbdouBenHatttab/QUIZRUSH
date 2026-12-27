"""Configuration centralisee de l'application QuizRush."""

import os


class Settings:
    """Parametres lus depuis les variables d'environnement."""

    # Connexion Redis (host = nom du service Docker a l'interieur du reseau)
    redis_host: str = os.getenv("REDIS_HOST", "localhost")
    redis_port: int = int(os.getenv("REDIS_PORT", "6379"))
    redis_db: int = int(os.getenv("REDIS_DB", "0"))
    redis_password: str | None = os.getenv("REDIS_PASSWORD") or None

    # Origines autorisees pour le navigateur
    cors_origins: list[str] = os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")

    # Duree de vie unique de toutes les donnees temporaires : 1 heure.
    # QuizRush est une application de session : profils, salons, scores et
    # historiques disparaissent seuls apres une heure sans activite.
    # Seules les questions et leurs index sont permanents.
    session_ttl: int = int(os.getenv("SESSION_TTL", "3600"))

    # Regles de jeu
    reveal_duration: float = float(os.getenv("REVEAL_DURATION", "3.5"))
    countdown_seconds: int = int(os.getenv("COUNTDOWN_SECONDS", "3"))
    max_history: int = 50

    # Import automatique des questions au demarrage
    auto_seed: bool = os.getenv("AUTO_SEED", "true").lower() == "true"


settings = Settings()
