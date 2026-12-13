# Phase 5 — live staff console

The same PostgreSQL inventory powers guest bookings, walk-ins, amendments, room assignment, cancellations and check-out. Staff operations use the property lock and existing single-owner room-night constraint. Hotel Admin and Reception are memberships for the Aurelia property.

## Upgrade and create staff accounts

Apply `hotel.0002` to the selected database after the Phase 4 files are merged. For local PowerShell from the repo root:

```powershell
cd backend
$py = ".\.venv\Scripts\python.exe"
& $py manage.py check
& $py manage.py migrate --plan
& $py manage.py migrate --noinput
& $py manage.py showmigrations hotel
& $py manage.py test
```

Use the project's existing Django accounts. For a fresh installation, create the bootstrap Django admin with `createsuperuser` and link that account to Aurelia:

```powershell
& $py manage.py createsuperuser
& $py manage.py seed_demo --admin YOUR_DJANGO_USERNAME
```

Use Django's infrastructure admin to create password-backed user accounts for reception. Staff users do not need Django admin-site privileges. A Hotel Admin can grant or revoke their hotel access in Staff Team. You can also use `seed_demo --reception EXISTING_USERNAME` on the dedicated synthetic demo database. The seed uses demo guest data, so avoid seeding a real property database. Store passwords privately. Hotel Admin manages existing-account access, not Django account creation. At least one active Hotel Admin membership must remain.

## Roles and front desk

| Role | Staff functions |
|---|---|
| Hotel Admin | Reception functions plus occupancy and booking-value overview, room types and rooms, base and dated rates, maintenance, team access, property details, guest records and audit history |
| Reception | Today's arrivals and due departures, booking search/details, walk-ins, assignment, eligible date changes and cancellations, check-in/out, room board and housekeeping |

Check-in requires a confirmed booking, a date within the booked stay, and a clean active room with no checked-in guest. Check-out releases room nights from the current hotel date forward and marks housekeeping dirty. Reservation state, housekeeping, active inventory and maintenance are separate. New bookings appear from the database on the next requests. Open reservations and arrivals screens also refresh every 10 seconds and on window focus. Booking value is the sum of non-cancelled bookings. Early checkout does not automatically change the agreed booking total or collect payments.

## Two Render origins

- Render backend environment: `DJANGO_CORS_ALLOWED_ORIGINS=https://YOUR-ACTUAL-FRONTEND.onrender.com`.
- Render frontend build environment: `VITE_API_BASE_URL=https://YOUR-ACTUAL-API.onrender.com`. Redeploy the frontend after any public environment change.
- Backend stays on HTTPS and the authorized deployment uses the dedicated PostgreSQL database. Use the existing Phase 1 direct migration procedure for the free tier before releasing the code.
- Staff sign-in issues a four-hour opaque bearer token. Only its hash is stored in the database. The frontend keeps the token in React memory and sends it in the Authorization header. In-console links retain it. A full reload or a new tab requires sign-in. No cross-site cookies or shared parent domain are required for the staff UI.
- Django checks the current property membership and role again on each private request. Signing out revokes the token when the API is reachable. Password changes invalidate issued tokens, and removing or changing a membership revokes its login sessions. The existing Django session API path still requires a CSRF token for writes.
- Verify the deployed browser network request to `/api/v1/staff/session/` returns the correct role. Test reception permissions directly and through the UI. Local two-origin testing checks the browser behavior, and live Render smoke testing still requires your actual service URLs.

## SEO and acceptance

Public hotel pages keep pre-rendering and remain discoverable through the public sitemap when indexing is explicitly enabled. Staff URLs are excluded from that sitemap, kept noindex and render a sign-in shell before auth. Staff API responses are no-store and noindex. Verify this for `/staff/guests/`, `/staff/audit/` and the login route too. Keep Phase 2 clean-route rules for Render. Guest drop-off, check-out and policy information should be verified with the property before public indexing.

Suggested acceptance: create one guest booking, sign in to Reception, find it, assign a room and check it in/out. Add a walk-in and verify the public availability count drops. In Admin, update a future rate and verify the corresponding guest quote, then review the audit event. Check that Reception cannot read or modify Admin-only settings with a direct API call.
