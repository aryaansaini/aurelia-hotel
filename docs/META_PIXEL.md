# Meta Pixel integration — Aurelia Hotel

## Purpose

The React frontend now includes an optional client-side Meta Pixel integration for public hotel marketing pages. Meta Pixel reports selected website events for advertising measurement. The Django backend and Neon database are unchanged.

## Step 1 — Operator configuration

Ask the authorized hotel marketing/account owner for the hotel's **Pixel ID** and approval to activate tracking. Do not use an unrelated Pixel ID. Keep automatic event collection and automatic advanced matching disabled in the hotel's Meta configuration; this integration intentionally limits what is shared. Do not add a second pixel or a duplicate Tag Manager integration.

## Step 2 — Local setup (Windows PowerShell)

From the extracted project root:

```powershell
cd frontend
npm ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
notepad .env.local
```

Keep the existing API URL and add or update the following setting using the authorized hotel's numeric ID (the value is blank by default):

```dotenv
VITE_META_PIXEL_ID=
```

Save and restart the frontend:

```powershell
npm run dev
```

The hotel booking API still needs its existing backend setup for live availability. No migration is required for this integration.

## Step 3 — How tracking works

- On supported marketing pages, an optional marketing consent panel appears when a valid ID is configured.
- Decline leaves the SDK unloaded. Allow marketing stores the preference, asynchronously loads Meta's browser SDK, disables automatic event configuration, initializes the ID, and tracks PageView.
- PageView is sent once per eligible document; ViewContent is sent on a known individual room page.
- Search is sent upon a valid availability form submission on an eligible marketing page. It is a search attempt, not a confirmed reservation or availability result.
- Contact is sent when a visitor clicks a configured hotel telephone/mail link on an eligible page. It does not prove that a call or email was completed.
- Footer Marketing privacy settings lets a visitor change consent. Withdrawal revokes tracking and reloads the current page to unload the SDK.
- No custom guest or booking fields are sent. The SDK is not added on staff, checkout, confirmation, lookup, availability/results, or unknown pages. Unrecognized query parameters are excluded; only the listed campaign tags and fbclid with restricted characters are allowed. Campaign tags must never contain personal information.
- The SDK itself may collect technical, cookie, referrer and URL data. The privacy policy explains this. No noscript tracking fallback is included.
- This property uses pay-at-property, so neither booking completion nor payment revenue is tracked in Meta. Do not present Search as a sale. Confirmed-booking measurement and payment attribution would be a separate privacy-reviewed phase.

## Step 4 — Test

```powershell
npm test
npm run build
```

Automated tests cover disabled/invalid ID, consent gating, duplicate initialization, approved event types, excluded routes and URLs, withdrawal and blocked storage. The production build changes Content Security Policy only for eligible pages when an ID is configured.

For live acceptance, the authorized operator should validate received events in Meta's own test tools or Pixel Helper using sample browsing activity:
1. Fresh browser profile, public home page, no choice: no Meta SDK network request.
2. Decline: no SDK request; booking remains usable.
3. Allow: one PageView; open a known room: PageView and ViewContent.
4. Submit valid availability search: Search (browser delivery may be lost during navigation or blocked by extensions).
5. Click a configured contact link: Contact.
6. Open checkout, booking lookup, confirmation or staff: no SDK request or event.
7. Withdraw from footer: no subsequent event transmission.
8. Verify campaign tags contain no personal data. Inspect the event payload before launch.

## Step 5 — Deployment

In the existing frontend Static Site build environment, the operator/deployment maintainer sets VITE_META_PIXEL_ID to the approved ID and rebuilds. A Vite variable is build-time and public. Do not use access tokens here. Preserve the existing VITE_API_BASE_URL. If hosting adds a separate HTTP CSP header, review it so only required Meta origins are allowed on eligible pages. Rebuild with the variable removed or blank to disable Pixel.

No Django settings, migrations, backend API changes, payments, or GitHub pushes are required.

## Meeting summary

"In Aurelia Hotel, I have integrated a consent-based Meta Pixel module in the React frontend. It records selected public page views, room detail views, availability search attempts and contact clicks, helping the marketing team measure visitor engagement from campaigns. We do not send guest form fields or run the pixel on staff or private booking pages. The actual hotel's Pixel ID and live event validation are pending. Our booking functionality and backend remain unchanged."

