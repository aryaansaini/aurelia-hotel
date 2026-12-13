# Phase 2 — Aurelia website and staff preview

Run `npm ci` and `npm run dev` from `frontend/`. Run `npm run build` for the deployable `dist/`. The Phase 1 Django service can still be run independently. The UI uses synthetic in-memory data and makes no Django requests.

## Screen-to-route map

| Surface | Route | Component |
|---|---|---|
| Hotel landing and stay search | `/` | Home / BookingForm |
| Room comparison | `/rooms` | Rooms |
| Room detail | `/rooms/deluxe-room`, `/rooms/premier-suite`, `/rooms/royal-residence` | RoomDetail |
| Amenities, photography and contact | `/amenities`, `/gallery`, `/contact` | HotelInfo |
| Sample room results | `/availability` | Availability |
| Itemized INR total and pay-at-property | `/checkout` | Checkout |
| Sample reservation acknowledgment | `/confirmation` | Confirmation |
| Private-code lookup design | `/booking-lookup` | BookingLookup |
| Staff sign-in preview | `/staff/login` | StaffLogin |
| Staff dashboard | `/staff` | Overview |
| Reservation search and detail | `/staff/reservations`, `/staff/reservations/detail` | Reservations / ReservationDetail |
| Arrivals and departures | `/staff/arrivals` | Arrivals |
| Room and housekeeping board | `/staff/room-board` | RoomBoard |
| Rates and rooms | `/staff/rates` | Rates |
| Staff and property settings | `/staff/team`, `/staff/settings` | Team / HotelSettings |

Shared components and styling are in `frontend/src/components/` and `frontend/src/style.css`. Sample rooms are in `frontend/src/data/hotel.js`. Suggested verification inputs: any valid future date range, 2 guests, Deluxe Room, sample guest details, and lookup code `AURELIA-DEMO`. Try a different lookup code for the error state. Staff references link to details. Use a nonsense search term to see the reservation empty state.

Preview forms don't persist input and the staff sign-in screen opens the synthetic console. Before real use, wire availability, booking creation, private token lookup and staff functions to authenticated Django APIs. Security, pricing, booking state, permission checks and data persistence belong to the backend. Keep real customer data out of this build.

## SEO and Render

The build generates HTML for each route with its title, description, heading and internal links. Demo builds default to `noindex` across all routes. Set `VITE_SITE_URL=https://your-verified-domain` for canonical and social metadata on public pages. After the owner approves all public copy and photography and verifies the real business details, set `VITE_ALLOW_INDEXING=true` and rebuild. The build then emits `sitemap.xml` with public URLs only. Staff, availability, checkout, confirmation, lookup and the 404 document always have `noindex`. Crawlers can fetch those pages to read the instruction. Submit the sitemap in Search Console after the live origin and routes are verified.

Render still builds from `frontend/` via `npm ci && npm run build` and publishes `dist`. Remove the Phase 1 catch-all rewrite to `/index.html` for this multi-page build. Verify a direct request to each clean path returns the matching page title and content, and unknown routes return a 404. If Render doesn't resolve a clean path directly, add an exact rewrite to the corresponding `/path/index.html`, such as `/rooms` to `/rooms/index.html`. Check the HTTP status, canonical URL and meta robots on the deployed origin before enabling indexing. Keep canonical paths consistent with the final hostname and redirects.

Property structured data and local listings should use verified address, contact details and business claims. This preview omits those fields rather than publishing sample business data as verified facts.

References: [Google JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) · [Google robots meta tags](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag) · [Render static site rewrites](https://render.com/docs/redirects-rewrites)

## Replaceable photography

Local optimized assets are in `frontend/public/images/`. Replace them with approved property photography and update the descriptive alt text. Sample photographs are from Unsplash.

| Asset | Source |
|---|---|
| `hero.webp`, `share.jpg` | [Hotel exterior](https://images.unsplash.com/photo-1542314831-068cd1dbfeeb) |
| `deluxe.webp` | [Deluxe room](https://images.unsplash.com/photo-1611892440504-42a792e24d32) |
| `suite.webp` | [Premier suite](https://images.unsplash.com/photo-1590490360182-c33d57733427) |
| `residence.webp` | [Royal residence](https://images.unsplash.com/photo-1566665797739-1674de7a421a) |
| `dining.webp` | [Dining room](https://images.unsplash.com/photo-1414235077428-338989a2e8c0) |
