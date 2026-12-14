import os

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401,F403

DEBUG = False
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY")
if not SECRET_KEY:
    raise ImproperlyConfigured("Set DJANGO_SECRET_KEY for hosted settings.")

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS")
if render_hostname := os.getenv("RENDER_EXTERNAL_HOSTNAME"):
    ALLOWED_HOSTS.append(render_hostname)
if not ALLOWED_HOSTS or "*" in ALLOWED_HOSTS:
    raise ImproperlyConfigured("Set explicit DJANGO_ALLOWED_HOSTS for hosted settings.")

CORS_ALLOWED_ORIGINS = env_list("DJANGO_CORS_ALLOWED_ORIGINS")

# Set this to the number of trusted forwarding proxies after verifying the
# ingress topology. Zero uses the direct peer and ignores forwarded IPs.
proxy_count = os.getenv("DJANGO_THROTTLE_NUM_PROXIES", "0")
if not proxy_count.isascii() or not proxy_count.isdecimal():
    raise ImproperlyConfigured("Set DJANGO_THROTTLE_NUM_PROXIES to a non-negative integer.")
REST_FRAMEWORK = {**REST_FRAMEWORK, "NUM_PROXIES": int(proxy_count)}

if redis_url := os.getenv("DJANGO_CACHE_URL"):
    if not redis_url.startswith(("redis://", "rediss://")):
        raise ImproperlyConfigured("Set DJANGO_CACHE_URL to a Redis URL.")
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": redis_url,
            "KEY_PREFIX": "aurelia",
            "OPTIONS": {"socket_connect_timeout": 2, "socket_timeout": 2},
        },
    }


database_url = os.getenv("DATABASE_URL")
if not database_url or not database_url.startswith(("postgres://", "postgresql://")):
    raise ImproperlyConfigured("Set a PostgreSQL DATABASE_URL for hosted settings.")
database = dj_database_url.parse(database_url, conn_max_age=0, ssl_require=True)
database["OPTIONS"]["connect_timeout"] = 5
DATABASES = {"default": database}

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
# Render's platform probe may use HTTP. The endpoint returns readiness only.
SECURE_REDIRECT_EXEMPT = [r"^api/health/$"]
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 3600
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
