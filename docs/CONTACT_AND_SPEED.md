# Aurelia contact and loading update

The original React layout uses Modulify’s Elsewhere travel template preview as design direction for editorial travel storytelling. Aurelia uses its own source, local property imagery, plum and champagne palette, booking screens and Django API. The Modulify project and its template source code were not imported.

## Public contact details

Set these variables in `frontend/.env.local` for Vite development and in the Render Static Site build environment for deployment. Rebuild after changing values:

- `VITE_HOTEL_EMAIL`: the hotel's verified reservations address.
- `VITE_HOTEL_PHONE`: a verified international phone number including `+` and country code.

Empty or invalid values render a labeled example email or masked phone. Verified values render clickable email and call links. The demo map stays labeled until a verified property location replaces it.

## Loading and free hosting

- Venue photos ship as local WebP. The browser chooses 440 px, 800 px or the original based on rendered size and device pixel ratio. Only the main image is marked high priority, while the gallery and room imagery lazy-load. Intrinsic dimensions reduce layout shifts.
- Public routes retain pre-rendered HTML. Opening the hotel landing page does not have to wait for Django. Focusing the date/guest search starts one best-effort health request for that page. Booking actions still use the real API with their existing loading, retry and idempotency behavior.
- Keep the frontend on Render Static Site and backend on the Django Free Web Service. Keep Neon and Render regions close where available. If using Neon's pooler for runtime connections, retain a direct Neon connection for migration commands.
- Render Free sleeps after 15 minutes of inactivity and can take about a minute to wake. Neon can also suspend idle compute. This update reduces frontend payloads and overlaps startup with guest input where possible. It does not change the hosting plan or promise a warm API after idle.

References: [Modulify template gallery](https://modulify.ai/templates) · [Render Free](https://render.com/docs/free) · [Neon pooling](https://neon.com/docs/connect/connection-pooling) · [Neon scale to zero](https://neon.com/docs/introduction/scale-to-zero)
