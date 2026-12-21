# Aurelia Hotel

A standalone hotel booking and front-desk application for a single demo property. The public website and staff console use the same Django booking API and room-night inventory.

## Demo links

| Page | URL |
|---|---|
| Hotel website | [aurelia-hotel-1.onrender.com](https://aurelia-hotel-1.onrender.com/) |
| Rooms and live availability | [Rooms & suites](https://aurelia-hotel-1.onrender.com/rooms) |
| Manage a guest booking | [Find a booking](https://aurelia-hotel-1.onrender.com/booking-lookup) |
| Hotel Admin and Reception | [Staff sign in](https://aurelia-hotel-1.onrender.com/staff/login) |
| Location and contact | [Contact & directions](https://aurelia-hotel-1.onrender.com/contact) |

| Demo role | Username | Access |
|---|---|---|
| Hotel Admin | `hotel_admin` | Booking and front-desk operations, rooms and rates, maintenance, team access, guest records, property settings, audit history and occupancy |
| Reception / Front Desk | `hotel_reception` | Arrivals and departures, reservations, walk-ins, room assignment, eligible date changes and cancellations, check-in/out and housekeeping |

Demo access is provided separately. Use sample guest details when testing. The address and map use a labeled Delhi landmark for the demo. Hotel contact details are configurable.

## How the booking flow works

1. Search by check-in date, check-out date and guest count. Availability covers the whole stay and excludes the check-out date.
2. Select a room and review the itemized INR quote. Django rechecks the rate and inventory before confirming a pay-at-property booking.
3. Save the confirmed booking reference and private lookup code. Use both to view or cancel an eligible reservation.
4. Staff can find the booking in Reservations. Website bookings and walk-ins share the same availability. The database allows only one allocation per physical room and night. Cancellation and early checkout release eligible unused nights.

## Project structure

| Folder | Contents |
|---|---|
| `frontend/` | React and Vite website, guest checkout, staff console, pre-rendered public pages and responsive WebP photos |
| `backend/` | Django and Django REST Framework, booking API, staff roles, migrations and regression tests |
| `docs/` | Local setup, API guides, deployment, rollback and release verification |

## Run locally

Use Node.js 22 or newer and Python 3.12. Run Django and Vite in separate terminals.

**Backend · Windows PowerShell**

```powershell
cd backend
py -3.12 -m venv .venv
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install -r requirements.txt
& $py manage.py migrate --noinput
& $py manage.py seed_demo
& $py manage.py runserver 127.0.0.1:8000
```

On macOS or Linux, create the environment with `python3.12 -m venv .venv` and run the same pip and Django commands using `.venv/bin/python`.

Local development defaults to SQLite. To use a development PostgreSQL database, copy `backend/.env.example` to `backend/.env` and set its connection value privately. Run `seed_demo` only against a demo database. To grant a local Hotel Admin role, create a Django user with `manage.py createsuperuser`, then run `manage.py seed_demo --admin YOUR_USERNAME`. A Hotel Admin can create a Reception login under **Team**.

**Frontend · from the repository root**

Copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_API_BASE_URL=http://127.0.0.1:8000` before starting Vite.

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open the [local hotel site](http://127.0.0.1:5173/) or [local staff login](http://127.0.0.1:5173/staff/login). Verify the backend at [local API health](http://127.0.0.1:8000/api/health/).

## Render and Neon

| Setting | Frontend | Backend |
|---|---|---|
| Service | Render Static Site | Render Free Web Service |
| Root Directory | `frontend` | `backend` |
| Build Command | `npm ci && npm run build` | `pip install -r requirements.txt && python manage.py collectstatic --noinput` |
| Publish or start | Publish `dist` | `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT` |
| Health | Direct page URLs | `/api/health/` |

Run migrations from the release commit against the dedicated Neon database before deploying schema-dependent code. Deploy the API, then set the frontend build variable `VITE_API_BASE_URL` to the API's actual HTTPS origin. Set `DJANGO_CORS_ALLOWED_ORIGINS` on the backend to the exact frontend HTTPS origin. Rebuild the static site when its public environment values change. Keep backend connection details in the backend environment. The [deployment runbook](docs/DEPLOYMENT.md) covers environment variables, clean paths and rollback.

The demo defaults to indexing off. Public pages are pre-rendered, and staff and booking pages carry `noindex`. After confirming the live domain and hotel details, set `VITE_SITE_URL` and enable `VITE_ALLOW_INDEXING` to generate the public sitemap. Render Free may take a moment to wake after idle time. Open the API health endpoint before a client walkthrough.

## Checks and references

- **Backend:** `python manage.py check`, `python manage.py showmigrations hotel` and `python manage.py test` from `backend/` using its virtual environment. PostgreSQL concurrency checks require a separate disposable test database.
- **Frontend:** `npm run build` from `frontend/`. Verify direct navigation to the staff login, live availability, booking confirmation and booking lookup.
- **Release smoke test:** Create a sample guest booking, find it in Reception, assign a room and test eligible check-in/out. Create a walk-in and confirm public availability drops. Cancel an eligible future booking and verify its inventory returns.
- [Booking API and seed guide](docs/PHASE3.md) · [Guest checkout](docs/PHASE4.md) · [Staff setup](docs/PHASE5.md) · [Release audit](docs/RELEASE_AUDIT.md) · [Contact settings and performance](docs/CONTACT_AND_SPEED.md)
- [Room galleries and hotel policies](docs/ROOM_GALLERY_AND_POLICIES.md)

### Optional marketing measurement
See [Meta Pixel setup and privacy checks](docs/META_PIXEL.md). The feature is off unless the frontend build has an approved Pixel ID and visitors allow marketing.
