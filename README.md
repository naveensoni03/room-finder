# RoomFinder

Full-stack student room discovery app built with React Native (Expo, TypeScript) and Django REST Framework.

## Project Structure
- backend/ - Django REST API (core & student_api)
- mobile/ - Expo React Native mobile app

## Getting Started
### Backend
Create `backend/.env` (it is Git-ignored) and add `SUPABASE_DB_URL` using the connection string from the Supabase Dashboard’s **Connect → Session pooler** section. Keep the database password private. Then run `cd backend; pip install -r requirements.txt; python manage.py migrate; python manage.py runserver`.

### Mobile
cd mobile; npm install; npx expo start

## Public deployment on Render

`render.yaml` defines the Django API and Expo web export. The API gets a generated `SECRET_KEY`; set `SUPABASE_DB_URL` as a private Render environment variable using the Supabase **Session pooler** connection string. The Django API connects to Supabase Postgres over SSL. No Render database, local MySQL, SQLite fallback, or mobile-side database credentials are used.

Supabase starts with an empty database until Django migrations and your approved listing data are present. Migrations run when the Render API starts. Listing data is not copied automatically from the old local MySQL database; import only the records you intend to publish into Supabase.

The published web app uses `https://room-finder-nf5k.onrender.com/api`. The Android app also needs a production APK built with that public API URL; the USB/Expo development session described below works only while the local computer and development server are available. For phone use away from the local network, the phone still needs an internet connection (for example, mobile data).

### Test on an Android phone without Play Store publishing

1. Connect the phone and computer to the same Wi-Fi network. Install the Expo Go app. This project uses Expo SDK 57, so get an SDK 57 compatible Android Expo Go build from https://expo.dev/go if your installed version rejects the project.
2. Start the Django API: `cd backend; python manage.py runserver 0.0.0.0:8000`. It reads `SUPABASE_DB_URL` from `backend/.env` and uses the same Supabase database as deployment.
3. In another terminal run `cd mobile; npx expo start --go --host lan`. Scan the QR code with Expo Go, or open its `exp://` address on the phone.
4. To test in the phone browser instead, run `cd mobile; npx expo start --web --host lan` and open the displayed LAN address in the phone browser.

Keep the terminals open while testing. The computer's Wi-Fi IP can change; use the address Expo displays each time. In development, the app sends API requests through the Expo server on the same port, which forwards them to Django on the computer. If the phone cannot open Expo at all, check that Windows Firewall allows the Expo port on the local network.

### Payments

Online payment is currently unavailable because no Razorpay account or API keys are configured. The room screen explains this before showing any payment method or amount. A real checkout needs a provider account, server-side order creation and verification, and a tested client checkout before payments can be accepted.

## Accounts, photos, maps and visits

Students can register with an email and password. Their profile, saved rooms, visit requests and reports are scoped to their authenticated account. Email/SMS verification and password-reset delivery are not configured. Guests can browse approved listings.

Owners can choose photos from the Android photo picker. The API validates and re-encodes JPEG/PNG/WebP images, strips metadata, and stores the compressed bytes in PostgreSQL so free web-instance restarts do not erase uploads. Limits are 5 MB per incoming image, 2 MB after compression, and 40 uploads per owner. This bounded store is intended for the current small deployment; a larger deployment should move image storage to an object store. Admins can remove unused uploads in Django Admin.

New listings and content edits enter `pending` moderation. Availability-only changes are immediate. Django Admin provides listing approval/rejection, owner-details review, and report resolution. Owner review does not imply phone verification. Existing listings are preserved as approved during migration `0004`.

Search supports budget, furnished, meals, sharing, college name and owner-provided college-distance filters. The native map uses OpenStreetMap/Leaflet with attribution; optional foreground location searches within 25 km using straight-line distance. Demo coordinates are illustrative city-area points. Properties without coordinates remain searchable in the list. Map tiles and scripts require internet access. The web fallback displays an OSM area map and a navigable list.

Students can request a future visit (within 90 days), owners can accept/reject with a reply, and students can cancel. Contact details are shared only with the owner of the requested property. A visit request does not reserve a room or take payment.

## Smart listing tools

Owners can publish visit slots; students request a listed slot, and accepted visits can schedule a local device reminder. Search alerts are saved to the student account and show newer approved matches. Listing pages show availability freshness (confirmed within 7 days, needs confirmation after 7 days, stale after 30 days), owner review status, missing listing details, and the count of open reports. Compare screens include rent, deposit, one-time move-in charges, and their estimated total. Listing Q&A answers only from fields saved in RoomFinder and states when information is missing; it does not call an external AI service.

Validation: `RENDER=true python manage.py test student_api` uses an isolated test database. Run `python manage.py migrate` on deployment. `python manage.py seed_demo_rooms` adds clearly labelled fictional examples and fills missing demo-map metadata without assigning real properties to fake owners.

## Author
Naveen Soni - https://github.com/naveensoni03
