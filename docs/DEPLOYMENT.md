# Deploy Aurelia on Render Free and Neon

Use the same Git branch for a Render Static Site and a Render Free Web Service. Use a dedicated Neon Free database for demo data. Keep any dev or test database separate.

## Render configuration

The Phase 2 static build generates individual HTML pages. Use the [Phase 2 routing and SEO instructions](PHASE2.md) when deploying it.

| Setting | Frontend Static Site | Backend Free Web Service |
|---|---|---|
| Root Directory | `frontend` | `backend` |
| Runtime | Static Site (Node.js build) | Python |
| Build Command | `npm ci && npm run build` | `pip install -r requirements.txt && python manage.py collectstatic --noinput` |
| Publish Directory | `dist` | — |
| Start Command | — | `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT` |
| Health Check Path | — | `/api/health/` |
| Rewrite | See the Phase 2 routing instructions | — |

Pin a supported Node.js version of 22 or newer and a Python 3.12 patch version in the dashboard, matching the versions used for your release checks where possible. A deploy with only root documentation changes does not need to rebuild either service.

## Environment variables

| Variable | Where | Example or purpose |
|---|---|---|
| `DJANGO_SETTINGS_MODULE` | Backend | `config.settings.hosted` |
| `DATABASE_URL` | Backend | Dedicated Neon PostgreSQL connection string with TLS |
| `DJANGO_SECRET_KEY` | Backend | Unique, randomly generated Django secret |
| `DJANGO_ALLOWED_HOSTS` | Backend | Comma-separated hostnames. Render's service hostname is also accepted automatically. |
| `DJANGO_CORS_ALLOWED_ORIGINS` | Backend | Exact frontend origin, e.g. `https://aurelia-demo.onrender.com`, without a trailing slash |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Backend | Set only for approved origins that need cross-origin CSRF-protected requests. Django admin on the API's own origin works without this setting. |
| `VITE_API_BASE_URL` | Frontend | API origin, e.g. `https://aurelia-api.onrender.com`. Reserved for API-backed UI work. |

Use Render's environment controls for secrets. Vite variables are public. Keep connection strings out of commits, logs and screenshots. Render service URLs above are examples. Replace them with the two actual URLs.

## Database setup and release

1. Create the private Git repository or push the updated source to your authorized repo. Create a Neon demo database near the API region and obtain its direct TLS connection string. Reserve the two Render service URLs. Leave auto-deploy disabled during initial setup until migrations are verified.
2. From a trusted local machine, check out the release commit and install the backend dependencies. Temporarily set `DATABASE_URL` in the backend process environment to the **direct demo database connection**. Use the backend virtual environment and run these commands with local settings from `backend/`:

   ```sh
   python manage.py migrate --plan --settings=config.settings.local
   python manage.py migrate --noinput --settings=config.settings.local
   python manage.py showmigrations --settings=config.settings.local
   ```

   Local settings here are used only for management commands. The Render API uses hosted settings. Windows users should run the equivalent commands with `.\.venv\Scripts\python.exe`.

3. If infrastructure admin access is needed, run `python manage.py createsuperuser --settings=config.settings.local` against that same demo database and enter credentials interactively. Run `python manage.py seed_demo --settings=config.settings.local` on the dedicated demo database when desired. See the [Phase 3 guide](PHASE3.md) for staff memberships and verification. Clear the temporary database environment value after setup.
4. Set backend environment variables and deploy the API. Open its HTTPS health URL and verify HTTP 200 with `{"status":"ok"}`. Confirm that admin static assets load. Deploy the static site with the actual API origin available during its build.
5. Load the frontend HTTPS URL and refresh a deep path to verify the route returns its own HTML. Confirm the browser can reach the health endpoint from the approved frontend origin and that the API omits the CORS allow-origin header for an unapproved origin. Record the working commit and both URLs.

Free Render APIs can take roughly a minute to wake after an idle period. Open the health URL shortly before a demo. Render's local filesystem is ephemeral. Store persistent database records in Neon.

## Rollback

Record the previous working commit for each service. If a release breaks, redeploy those service versions where supported or revert the Git changes and deploy the revert. Verify health, frontend load and affected operations after rollback. Keep schema changes backwards-compatible during releases. Before a risky migration, make a recoverable backup or Neon branch and verify the target before restoring. Rolling back code alone does not reverse database changes.

References: [Render Free](https://render.com/docs/free) · [Render monorepos](https://render.com/docs/monorepo-support) · [Render rewrites](https://render.com/docs/redirects-rewrites) · [Neon connections](https://neon.com/docs/connect/connect-from-any-app)
