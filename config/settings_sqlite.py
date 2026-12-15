"""Local SQLite development settings; PostgreSQL settings remain in settings.py."""
from pathlib import Path

from .settings import *  # noqa: F403


# This module is for local development only.
DEBUG = True
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

SQLITE_DATABASE_PATH = BASE_DIR / "data" / "civic_backend.sqlite3"
SQLITE_DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": SQLITE_DATABASE_PATH,
    }
}
