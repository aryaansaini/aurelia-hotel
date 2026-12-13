import os

import dj_database_url

from .base import *  # noqa: F401,F403

DEBUG = True
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY") or "django-insecure-local-development-only"
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,[::1]")
CORS_ALLOWED_ORIGINS = env_list(
    "DJANGO_CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
database_url = os.getenv("DATABASE_URL")
DATABASES = {
    "default": dj_database_url.parse(database_url)
    if database_url
    else {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}
}
