# Room galleries and hotel policies

## Upgrade

Apply `hotel.0004_room_gallery` to the selected demo database before deploying the new API. From the backend folder on Windows:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate --noinput
.\.venv\Scripts\python.exe manage.py showmigrations hotel
```

For Render, apply the migration using the direct Neon connection, deploy the backend, then rebuild the static site. Keep the frontend API origin configured through `VITE_API_BASE_URL`.

## Publish a room

In **Staff → Rates & inventory → Add room type**, enter the slug, name, description, capacity, rate, size, bed configuration and optional comma-separated amenities. Choose up to four still JPEG, PNG or WebP files. Each original can be up to 4 MB and 16 megapixels.

Set the type active and enter an unused **First physical room number** to create sellable inventory in the same save. Alternatively, add a physical room later via **Add or update physical room**. The active type appears in **Rooms & suites** after a refresh. Booking availability also depends on active physical inventory, occupancy and dates.

Editing a room type without new files preserves its gallery. Uploading new files replaces it. Guests can swipe the gallery or use the previous and next buttons. The sample room galleries include labeled demo property images. Approved room images can replace them from the staff form.

The backend decodes and re-encodes each upload to WebP. The resized bytes live in PostgreSQL and persist across Render Free restarts. Check Neon storage usage when adding photos. The public API returns the gallery URLs and metadata without embedding image bytes.

## Hotel policies

`/policies` is linked from the footer, booking summary and room detail. It explains the demo’s reservation, pay-at-property, change, cancellation and guest information rules. Confirm property-specific policies with the hotel before launch. The static build generates the policies page and includes it in the sitemap when public indexing is enabled.
