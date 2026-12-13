# Aurelia release audit and UI update

## What changed

- Published Rooms and home sections read the live room catalog. New active types and their current base prices appear after refresh. Authored public room pages remain pre-rendered. New room types use the catalog detail route until dedicated public copy and photography are supplied.
- Availability identifies sold-out types for the selected dates. Walk-in operators check a live quote before confirming and see the nightly breakdown. Booking verifies the quoted amount and remaining inventory again during the transaction. Cancellation reopens eligible room nights.
- Hotel Admin can create a Reception login from Team. The form grants only Reception permissions and protects the password using Django validation and hashing. Existing-user access assignment stays available separately.
- Staff login adds a database-backed per-account attempt budget on top of the existing request throttle. The budget survives a worker restart. Expiring sessions, revocation and database-backed role checks remain enforced.
- The production frontend includes a Content Security Policy and referrer protection. Its allowed API origin comes from the public build variable. Use the static-site HTTP response headers below to control framing.
- The hotel homepage, navigation, room cards, checkout surfaces and staff console retain the same Aurelia identity and booking routes. Photos are replaceable demo assets. An optional Modulify brief below provides the design direction and integration constraints for a separate draft.

## Upgrade a Phase 5 repository

1. Merge this overlay into a clean Phase 5 branch. Keep existing environment files and database credentials.
2. Verify the intended database before applying `hotel.0003_staff_login_budget`. In PowerShell, from the repo root:

   ```powershell
   cd backend
   $py = ".\.venv\Scripts\python.exe"
   & $py manage.py migrate --plan
   & $py manage.py migrate --noinput
   & $py manage.py showmigrations hotel
   & $py manage.py test
   ```

   The migration adds two staff login metadata fields. If rollback is necessary, deploy the previous compatible source first and leave those additive columns in place unless there is a reason to remove them. Never run the regression suite against a live demo database. The default test settings isolate SQLite. PostgreSQL tests require a dedicated loopback test instance named `aurelia_test`.

3. Restart Django, then build Vite with the correct `VITE_API_BASE_URL`. The build accepts HTTPS API origins and loopback HTTP for development smoke tests. Set Neon credentials only in the backend environment.
4. In the Render Static Site header settings, apply `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff` for all site paths. Use exact frontend/backend origins. Recheck direct links and headers after deployment. The hosted Django check reports optional HSTS subdomain/preload flags. Review these with the final domain configuration before enabling them.
5. Keep demo indexing off. For approved publication, use the existing final domain and indexing flags. The test build verifies public canonical pages and protected noindex pages separately. Hosting acceptance still needs the actual Render URLs and a dedicated demo database.

## Hand verification

| Test | Expected |
|---|---|
| Hotel Admin → Rates & inventory → add room type and physical room | Room persists and active catalog lists the new type |
| Set a dated nightly override | Public or walk-in quote shows exact INR decimal amount and nightly breakdown |
| Create Reception login via Team | Reception can sign in and access Front Desk only |
| Confirm walk-in in a one-room type | Public search shows sold out for that date range |
| Cancel eligible walk-in | The room returns to public availability |
| Send two simultaneous requests for the last room | On PostgreSQL one returns 201 and the other 409 |
| Guest books the reopened room | Confirmation has real reference and the Front Desk sees that booking |

References: [Modulify project setup](https://modulify.ai/docs/projects/create-a-project) · [OWASP authentication](https://github.com/OWASP/CheatSheetSeries/blob/master/cheatsheets/Authentication_Cheat_Sheet.md) · [OWASP HTTP headers](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html)

## Modulify brief for an optional separate draft

Design Aurelia Hotel, Delhi with a deep olive and ivory palette, restrained brass details, editorial serif headings and documentary-style hotel photos. Design desktop and mobile pages for the guest landing page, rooms, room detail, amenities, quote and checkout, and a practical staff console. Make date search dominant, show INR nightly and total prices separately, and design clear sold-out, loading and error states. Keep hotel photography replaceable and preserve accessible labels, room capacity information and prominent staff actions. Produce React components and scoped CSS in a separate draft. Keep Aurelia's existing Django API and Vite routes as the implementation reference. Do not replace an existing GitHub repository with the draft.

## Presentation refresh and demo map

This refreshed Audit ZIP includes the navy, terracotta and warm sandstone treatment for guest and staff pages. The guest header has a single-line desktop navigation, a compact mobile menu and keyboard dismissal. Location & directions shows a clearly labeled public demo pin at Jantar Mantar, Sansad Marg, Connaught Place, New Delhi, Delhi 110001, India. It includes a responsive Google Maps embed, an external directions link and a nearby-metro reference.

The display information lives in `frontend/src/data/hotel.js`. Replace the demo location and marker with the hotel-approved address before client publication. The frontend CSP allows the Google Maps frame without widening permissions for scripts or unrelated frame hosts. The existing `hotel.0003_staff_login_budget` migration is still the only migration in this Audit ZIP.
