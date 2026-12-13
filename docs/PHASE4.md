# Phase 4 — guest booking UI connected to Django

The guest pages use the existing Aurelia React design and Phase 3 Django API. Existing staff screens continue to use demo data. No database schema changes are included.

## Local setup

1. In `backend/.env`, set the Django secret and choose SQLite for a local smoke test or set `DATABASE_URL` to the dedicated Neon demo database. For this example, allow the exact frontend origin with `DJANGO_CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173`. Apply Phase 3 migrations to the selected database and run `seed_demo` if the Aurelia inventory is missing.
2. Run Django on `127.0.0.1:8000`. In `frontend/.env.local`, set `VITE_API_BASE_URL=http://127.0.0.1:8000`. The value is the public API origin without `/api/v1`. Keep credentials in the backend environment.
3. Run `npm ci` and `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` from `frontend/`. Try dates in the future, select a room and submit guest details. Save the reference and lookup code from confirmation, then test lookup and cancellation.
4. Run `npm run build` from the frontend and `python manage.py test` from the backend. By default Django tests use a separate in-memory SQLite database.

## Checkout and recovery

Availability, nightly breakdown, total, confirmed reference and booking status come from Django. Checkout sends the amount explicitly reviewed by the guest. Django compares it with the current total during the same inventory transaction. If the price changes, the UI reloads the quote and requires another confirmation. When a room sells out, guests can return to search with the same dates and guest count.

Render Free may take about a minute to start. Guest requests have a 75-second timeout and can be retried. If a booking response is interrupted, retry on the same checkout page so the UI sends the exact original payload and idempotency key. The form retains its values during that retry. Booking submission and lookup codes are kept out of URL parameters. The receipt is saved in session storage for the current browser tab after the server confirms. If session storage is unavailable, the real receipt is shown inline. Keep the lookup code private. No email is sent by this phase.

## Render and SEO

Set `VITE_API_BASE_URL` to the backend HTTPS origin in the frontend build environment and rebuild. Add the exact deployed frontend origin to the backend CORS origins. Follow the clean-route setup in [Phase 2](PHASE2.md).

Public hotel pages continue to pre-render, including the home page, room pages and venue information. Live inventory, rates and customer bookings are loaded in the browser flow. Publication still requires a verified `VITE_SITE_URL` and explicit `VITE_ALLOW_INDEXING=true`. The sitemap contains public routes only. Search, checkout, confirmation, lookup and staff pages remain noindex. The booking API also retains its noindex and no-store responses.
