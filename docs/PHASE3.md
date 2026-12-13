# Phase 3 — standalone booking API

## Run on Windows

From the repo root, with dependencies installed in the Phase 1 backend virtual environment:

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py migrate --plan
.\.venv\Scripts\python.exe manage.py migrate --noinput
.\.venv\Scripts\python.exe manage.py seed_demo
.\.venv\Scripts\python.exe manage.py showmigrations hotel
.\.venv\Scripts\python.exe manage.py test
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

For a local SQLite smoke test, leave `DATABASE_URL` unset in the shell and backend .env. Expect `[X] 0001_initial` and a seeded catalog at `http://127.0.0.1:8000/api/v1/rooms/`. With Neon, migrate from an authorized environment after verifying the database target, then seed the dedicated demo database. SQLite records are separate from Neon records.

The seed adds a single Aurelia property, three room types matching the public page slugs, six physical rooms, one temporary nightly override, a sample reservation and a future maintenance block on first setup. Existing values and operations are preserved on rerun. Profiles are synthetic and the command creates no passwords. For staff testing, provision a Django account privately and rerun `seed_demo --admin <existing-username>` or `seed_demo --reception <existing-username>`. A Django account must have a membership for the Aurelia property to use staff endpoints. Local browser tests can sign into Django admin when using a Django admin account. Staff API requests authenticate with a Django session, and writes require CSRF. The Phase 2 staff UI remains a preview.

## Guest API contract

All paths below start with `/api/v1/`. See [Phase 2 routing](PHASE2.md) for the frontend route map.

| Method and path | Request | Response |
|---|---|---|
| GET `rooms/` | None | Property, currency and room types |
| GET `availability/` | Query fields `check_in`, `check_out`, `guest_count` | Room types with full-stay available unit counts and totals |
| POST `quotes/` | Stay fields and `room_type` | String-valued INR total, nightly breakdown and pay-at-property |
| POST `bookings/` | Quote fields plus `guest` object and UUIDv4 `Idempotency-Key` header | 201 confirmed reservation or 200 retry, with private lookup token |
| POST `bookings/lookup/` | JSON `reference` and `lookup_token` | Booking status and stay summary |
| POST `bookings/cancel/` | JSON `reference` and `lookup_token` | Cancelled booking summary |

Booking example
```json
{
  "room_type": "deluxe-room",
  "check_in": "2027-01-14",
  "check_out": "2027-01-16",
  "guest_count": 2,
  "guest": {"name": "Demo Guest", "email": "guest@example.invalid"}
}
```

Choose dates in the future when trying the example. The optional guest phone is accepted in the guest object. The server computes prices from nightly overrides and the default rate. Quotes and availability are snapshots. Booking checks prices and inventory again inside the transaction. Check-out is excluded from inventory and pricing. Hotel-local dates use Asia/Kolkata. The prototype accepts stays up to 30 nights and allows cancellation through check-in date.

Reuse the same UUIDv4 key for retries of the same booking payload. A successfully used key with a different payload returns 409 `idempotency_conflict`. An unavailable room returns 409 `unavailable`. Invalid input returns 400. A wrong or expired lookup token returns 404. Treat lookup tokens and idempotency keys as private and avoid putting them in URLs or logs. Lookup tokens expire 30 days after checkout and changing the Django signing secret invalidates previous tokens. Guest responses carry no contact details or room numbers.

## Staff API contract

| Method and path | Role | Function |
|---|---|---|
| GET `staff/reservations/` | Admin or Reception | Latest 100 Aurelia reservations |
| GET `staff/reservations/<reference>/` | Admin or Reception | Reservation details |
| POST `staff/walk-ins/` | Admin or Reception | Create booking with the same body and idempotency header |
| POST `staff/reservations/<reference>/amend/` | Admin or Reception | Replace dates using `check_in` and `check_out` |
| POST `staff/reservations/<reference>/cancel/` | Admin or Reception | Cancel eligible reservation |
| POST `staff/maintenance/` | Admin | Block `room`, `start`, `end`, and `reason` |
| POST `staff/maintenance/<id>/release/` | Admin | Release current and future maintenance nights |
| GET `staff/audit/` | Admin | Latest 100 redacted operational events |

Every inventory write locks the property row before reading or changing inventory. The database also enforces one owner per physical room and night across reservations and maintenance. This favors correctness for the single-hotel demo. A conflicting amendment rolls back the entire change. Amendments retain the original physical room when it remains available for the new dates.

## Tests and SEO

`python manage.py test` uses isolated in-memory SQLite by default, ignoring normal `DATABASE_URL`. To run concurrency tests, set `TEST_DATABASE_URL` to a disposable **loopback** PostgreSQL database called `aurelia_test`. Use a database role authorized to create its Django test database, `test_aurelia_test`. The test profile rejects remote targets. Keep it separate from the Render or Neon demo database.

Phase 2’s public HTML, metadata and sitemap behavior carry forward. The API supplies `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store` on all versioned responses. Public SEO continues to use crawlable public room pages. Private data and reservation paths stay outside the sitemap. Phase 4 can connect the frontend while preserving the pre-rendered public pages and noindex booking routes.
