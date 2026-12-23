# Qurve

Qurve is a restaurant ordering prototype with a Laravel API and a React/TypeScript interface. Owners manage a digital menu and table QR codes; guests browse a table menu and place orders; staff manage the order queue.

## Current state

| Area | Implemented | Still needed before real use |
| --- | --- | --- |
| Menu and tables | Owner CRUD, image-to-menu draft route, QR links | Review AI output and harden the Gemini error path before supplying a key |
| Ordering | Table-scoped guest orders, item snapshots, staff queue, status polling | Complete role-specific workflows, order-state rules, and a connected hosted journey |
| Realtime | Reverb events and private staff channels | Verify browser auth after login and hosted reconnection; anonymous guests currently poll |
| Payments | Stripe/Chapa prototype endpoints | Replace unfinished checkout flows and add verified callbacks, reconciliation, and provider eligibility checks; do not use them for real charges |
| Operations | SQLite local setup | Deployment, backups, monitoring, and production configuration |

The backend currently uses Laravel 13 and PHP 8.3+; the frontend uses React 19, TypeScript, Vite 8, and Tailwind CSS 4. The AI extractor calls a Gemini endpoint when configured, but it has not been validated as a safe production integration. Do not add live AI or payment credentials yet.

## Local setup

~~~powershell
cd backend
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve
~~~

For an optional local-only demo owner, set your own QURVE_DEMO_OWNER_EMAIL and QURVE_DEMO_OWNER_PASSWORD (at least 12 characters) in the ignored backend/.env, then run php artisan db:seed. The default seed creates no account and never publishes a known password. Alternatively, use POST /api/owner/register with your own owner credentials.

In another terminal:

~~~powershell
cd frontend
npm ci
~~~

Create an ignored frontend/.env.local:

~~~text
VITE_API_URL=http://localhost:8000
VITE_REVERB_APP_KEY=
VITE_REVERB_HOST=localhost
VITE_REVERB_PORT=8080
VITE_REVERB_SCHEME=http
~~~

VITE_API_URL may be the API origin or a full URL ending in /api; the client normalizes both. Start the frontend with npm run dev. The backend's default SQLite connection is suitable for local development. Reverb is optional for the basic customer flow, which polls order status.

## Verification

~~~powershell
cd backend
php artisan test

cd ../frontend
npm ci
npm run build
~~~

The feature tests cover restaurant isolation for public menu items, order operations, owner management routes, broadcast channel callbacks, cash-payment labels, QR token generation, and safe default seeding. The customer and staff interfaces still need a full connected browser test before release.

## Repository layout

- backend/: Laravel API, models, migrations, events, and tests.
- frontend/: React customer, staff, and owner interfaces.
- .github/workflows/ci.yml: Linux backend tests and frontend build for pull requests.

No real customer data or payment credentials belong in this repository.
