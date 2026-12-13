"""Tests use in-memory SQLite or a deliberately named loopback PostgreSQL database."""
import os

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401,F403

SECRET_KEY = "django-insecure-aurelia-test-only"
ALLOWED_HOSTS = ["testserver", "localhost"]
DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}}

if database_url := os.getenv("TEST_DATABASE_URL"):
    database = dj_database_url.parse(database_url)
    if (
        database["ENGINE"] != "django.db.backends.postgresql"
        or database["HOST"] not in {"localhost", "127.0.0.1", "::1"}
        or database["NAME"] != "aurelia_test"
        or database.get("OPTIONS")
    ):
        raise ImproperlyConfigured("TEST_DATABASE_URL must target a disposable loopback PostgreSQL database named aurelia_test.")
    DATABASES = {"default": database}
