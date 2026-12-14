# Aurelia Hotel pre-launch audit

**Decision — NOT READY FOR PRODUCTION.** The local demo can be reviewed with synthetic bookings. Public launch needs a verified domain and staging release, approved real hotel and privacy details, and production abuse protection and operational checks.

## Scope

Audited GitHub `main` at `1366297` plus the changes in this patch. The site uses React 19 and Vite with pre-rendered HTML and client-side hydration, and a Django 5.2 / DRF API. The repository documents Render Static Site, a Gunicorn backend and Neon PostgreSQL. The audit used disposable local databases and local HTTP. No production deployment, migration or reservation data was touched.

Public pages include home, rooms and three published room details, amenities, gallery, contact, hotel policies, privacy and terms. Guests use the API for price quotes and pay-at-property reservations. Staff manage bookings, inventory, rates and room photos through role-restricted endpoints. Google Maps is optional on the contact page.

## Verification checklist

| Area | Status | Evidence and follow-up |
| --- | --- | --- |
| Sitemap and robots | PASS locally | Test indexing build emits 11 canonical public URLs and a sitemap reference in robots.txt. Demo indexing defaults off. Staff and transaction pages stay noindex and can be fetched by crawlers so they can read that directive. |
| Titles, canonical and social metadata | FIXED | Public HTML is pre-rendered with page-specific titles and descriptions. Added explicit X title, description and image. Canonicals and previews require the approved HTTPS origin. New staff-created room types use the query-based catalog and need authored clean routes if individual indexing is desired. |
| Privacy and terms | NEEDS CONFIGURATION | Added footer-linked drafts and retained the existing hotel policies. The operator needs to confirm business identity, privacy contact, retention, supplier disclosures and final guest, liability and dispute terms. |
| Cookies and third-party content | FIXED | No analytics or ads were found in the frontend. The Google Maps frame now loads after the visitor requests it. Booking confirmation uses tab session storage and infrastructure admin uses session and CSRF cookies. Confirm consent requirements against actual production integrations and audience before enabling tracking. |
| Secrets and dependencies | PASS for checks performed | Environment examples contain placeholders and Git ignores local overrides. The limited history scan covered environment filenames and common key signatures. It is not a complete credential scan. npm audit reported zero known advisories for the locked frontend dependency tree. Backend dependency advisory scanning remains open. |
| HTTPS and headers | NEEDS CONFIGURATION | Django deployment check with synthetic hosted settings raised two HSTS warnings for subdomains and preload. HTTPS redirect, cookie settings, exact CORS configuration and frontend meta CSP were inspected. Confirm HTTP redirects, proxy trust, security response headers and mixed content on staging before enabling domain-wide HSTS. |
| Access controls and booking abuse | FIXED locally | Added separate public booking-write and shared lookup/cancel request limits. The suite covers the 429 response, staff role boundaries, CSRF, staff session expiry and revocation, and private lookup. Hosted throttles use per-process cache unless configured otherwise. Configure a shared cache or edge protection and verify client-IP handling before public launch. |
| Form validation and room uploads | PASS locally | Server-side checks cover stay dates, guest inputs, price changes and duplicate booking attempts. Staff photo tests cover publication, invalid input and rejection for Reception. Uploads are re-encoded as WebP with count, file size and pixel bounds. Verify real browser staff upload and role workflows on staging. |
| Responsive design | PASS for sampled routes | Chromium checked 16 pages at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. No horizontal page overflow was detected in these states. Authenticated staff screens, all interactive states and real-device touch remain open. |
| Accessibility | FIXED | Fixed wordmark accessible names and room-card heading levels. Axe reported zero violations on eight sampled routes after the fixes. Checked guest navigation Escape and focus restoration, gallery arrow movement and the map loading control. Automated checks do not establish WCAG conformance. |
| Images and favicon | PASS locally | Responsive WebP sizes, alt text, dimensions and lazy loading are already present for authored photos. The homepage hero is eager. SVG favicon is linked. Review replacement photo rights, descriptive text for staff uploads, and iOS icon requirements before launch. |
| 404 and internal links | FIXED locally | The preview serves known clean paths and an unknown path returns HTTP 404. Added navigation to the branded error page. The sampled crawl found 18 reachable internal link and asset targets. Check production hosting rules, external directions and real contact links when available. |
| Analytics and Search Console | NEEDS CONFIGURATION | No analytics property or Search Console account was available. Approve data collection, configure identifiers and consent if needed, verify domain ownership and submit the live sitemap. Keep demo builds noindex. |
| Functional reliability | PASS locally | The seeded API health check succeeded. PostgreSQL passed all 26 tests, including the three concurrency cases. SQLite passed 23, with the three PostgreSQL-only cases skipped. Chromium completed a guest booking, private lookup and cancellation against seeded SQLite. Production service logs, backup recovery, hosted PostgreSQL and staging smoke tests remain open. |

## Security findings

- **High launch risk** — public request budgets are currently soft application controls. Use trusted client-IP handling and shared or edge rate limiting, then verify with the real worker and proxy topology. DB-backed staff login attempt tracking remains active across workers.
- **Medium** — confirm production framing protection, MIME sniffing protection and TLS on the served static site. Meta CSP cannot enforce `frame-ancestors`; use response headers on the host. Validate attachment upload limits at the hosting ingress as well as in Django.
- **Low** — HSTS subdomain and preload values require a domain-wide HTTPS decision. Avoid enabling either while any covered host still relies on HTTP.
- The limited source and local testing did not establish a complete critical-finding inventory. Do not treat the audit as a penetration test or disclosure of credentials.

References — [DRF throttling and cache behavior](https://www.django-rest-framework.org/api-guide/throttling/) · [MeitY Digital Personal Data Protection Rules and enforcement timeline](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa)

## Performance

One local Lighthouse mobile homepage run on the indexing fixture scored **100 performance, 100 accessibility, 100 best practices and 100 SEO**. It measured FCP 0.8 s, LCP 1.5 s, CLS 0 and TBT 0 ms. This is a local lab result. Real-user INP and hosted response times remain unmeasured. The built assets weighed about 294 kB JavaScript and 19 kB CSS before compression, or 89 kB and 5 kB gzip. The shared entry bundle includes staff code even on guest pages. Treat splitting and the cold hosted API as follow-up measurements. The contact page now defers its third-party frame until requested.

## Release gate scores

One point per named gate in each row. A gate earns a point only when supported by local evidence. The overall result is the mean of the seven gate completion percentages, not a Lighthouse score or security certification.

| Area | Score | Passed / open gates |
| --- | ---: | --- |
| Security | 60% | Role boundaries, request protections and local secret handling passed. Hosted TLS/headers and distributed abuse protection open. |
| SEO | 75% | Public metadata, sitemap policy and private noindex passed. Production domain and Search Console open. |
| Performance | 50% | Local homepage lab and image delivery checks passed. Hosted latency and field Core Web Vitals open. |
| Accessibility | 67% | Sampled automated and selected keyboard checks passed. Full manual coverage open. |
| Responsive design | 67% | Guest layouts and staff sign-in passed sampled width checks. Authenticated screens open. |
| Functional reliability | 67% | Local automated suite and browser guest workflow passed. Hosted end-to-end acceptance open. |
| Legal and privacy | 33% | Draft notices based on source behavior are in place. Operator approval and applicable legal review open. |
| **Overall** | **60%** | Public launch gates remain open. |

## Before opening real reservations

1. Confirm the actual guest and API domains, deploy these changes to staging with indexing disabled and verify clean routes, the real 404 response, redirects, response headers and allowed CORS origin.
2. Apply existing migrations through `hotel.0004_room_gallery` on the approved database after checking the migration plan and backups. This patch adds no migrations. Verify restore and rollback on disposable staging data.
3. Rehearse guest booking, lookup and cancellation, staff roles, walk-ins, pricing, maintenance and room upload on the hosted stack. Inspect server logs for errors and remove any sensitive diagnostic output.
4. Confirm legal entity, verified contacts, address, photos, privacy request process, retention and accepted booking terms. Have the owner and qualified legal reviewer approve the public copy.
5. Once approved, configure the canonical HTTPS URL, publish and validate the live sitemap and Search Console. Add analytics only with an approved account, event schema and consent setup where applicable.

## Follow-up changes

The guest entry no longer loads the staff console JavaScript. Staff HTML still pre-renders and the console loads on staff routes. Hosted deployments can now share throttle counters using Django's Redis cache through `DJANGO_CACHE_URL`. Set `DJANGO_THROTTLE_NUM_PROXIES` only after verifying the trusted forwarding chain. The default zero ignores forwarded IP values and can group clients behind the same ingress. DRF request limits still use a non-atomic cache update. Use ingress protection for strict abuse limits.

The build reduced the guest entry from 294 kB to 271 kB (89.2 to 83.5 kB gzip). Chromium verified that the guest homepage does not request the staff chunk and that staff sign-in, sign-out and four authenticated screens work at nine viewport widths. SQLite passed 23 tests and skipped three PostgreSQL-only tests. The Redis settings were checked with a synthetic URL. Live cache connectivity remains pending.

A full launch decision still depends on testing the actual hosted domains, cache, proxy, database recovery and release workflows, and on approved hotel and legal information.
