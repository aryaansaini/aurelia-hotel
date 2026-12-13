# Aurelia Hotel

Aurelia's React/Vite hotel website and standalone Django API live in one repository.

| Folder | Purpose |
|---|---|
| `frontend/` | Public hotel website, demo booking and staff preview |
| `backend/` | Django/DRF API scaffold and database readiness endpoint |
| `docs/` | [Render Free + Neon deployment runbook](docs/DEPLOYMENT.md) |

## Run locally

Use Node.js 22 or newer and Python 3.12. Open two terminals in the repository root.

**Frontend**

```sh
cd frontend
npm ci
npm run dev
```

Open the Vite URL, normally http://localhost:5173. Website copy and sample hotel details live in `frontend/src/data/hotel.js`. Guest booking screens use the Django API. Staff screens use the Django API and require a property-scoped account. Rates, contact details and externally hosted photos should be verified before a client release.

**Backend on Windows PowerShell**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

**Backend on macOS/Linux**

```sh
cd backend
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python manage.py migrate
.venv/bin/python manage.py runserver 127.0.0.1:8000
```

Open http://127.0.0.1:8000/api/health/. The API returns HTTP 200 with `{"status":"ok"}` when it can query the database and HTTP 503 with `{"status":"unavailable"}` when it cannot. Local settings default to SQLite. To use development PostgreSQL, copy `backend/.env.example` to `backend/.env` and set a development `DATABASE_URL`. Use a separate database for tests.

See the [Phase 2 screen map and SEO setup](docs/PHASE2.md) and the [Phase 3 booking API and seed guide](docs/PHASE3.md).

## Quick checks

Run `npm ci && npm run build` from `frontend/` and `python manage.py check` from `backend/` using its virtual environment. Hosted settings require PostgreSQL and an explicit secret. Django's infrastructure admin is available at `/admin/` after migrations and explicit account creation.

See the [Phase 4 guest booking and deployment guide](docs/PHASE4.md).

See the [Phase 5 staff setup and Render guide](docs/PHASE5.md).
