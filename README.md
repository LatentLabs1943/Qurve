# Qurve

Qurve is a restaurant ordering prototype with a Laravel API and a React/TypeScript interface. Owners manage a digital menu and table QR codes; guests browse a table menu and place orders; staff manage the order queue.

## Current state

| Area | Implemented | Still needed before real use |
| --- | --- | --- |
| Menu and tables | Owner CRUD, image-to-menu draft route, QR links | Validate the AI flow before providing a production key |
| Ordering | Table-scoped guest orders, item snapshots, staff queue, forward-only kitchen and item states, customer and staff polling | Verify a connected hosted journey with dedicated test records |
| Realtime | Reverb events, private staff channels, and polling fallback | Verify hosted WebSocket delivery after configuring app credentials |
| Payments | Staff-confirmed cash settlement | Implement Polar checkout with verified callbacks; prototype Stripe/Chapa routes are disabled |
| Operations | SQLite local setup, combined Docker image, optional Netlify static config | Verify the live deployment, backups, and monitoring |

The backend uses Laravel 13 and PHP 8.3+; the frontend uses React 19, TypeScript, Vite 8, and Tailwind CSS 4. Menu extraction returns a clear unavailable response without a Gemini key. Do not add live AI or payment credentials yet.

The order lifecycle is placed → in progress → ready → delivered. Staff advance individual items from pending → preparing → done while the order is in progress; all items must be done before the order is ready. Guests may cancel an unpaid placed order. Staff record delivery, after which the guest may confirm receipt. Delivered and cancelled orders cannot be reopened. Guest and staff screens poll when Reverb is not configured.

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

## Free demo deployment

- The root `Dockerfile` builds React and Laravel into one Render Free service. Set `APP_KEY`, `APP_URL`, `DB_URL`, `FRONTEND_URL`, and `SESSION_SECURE_COOKIE=true` in the service environment. Use a dedicated Neon Free PostgreSQL project and never commit its connection URL. The start script applies migrations before accepting traffic. The container filesystem is temporary.
- `frontend/netlify.toml` is an optional separate frontend configuration. It proxies `/api/*` to Render to keep guest cookies on the frontend's origin. Configure the Netlify site base directory as `frontend` and verify the proxy target before switching traffic to it.
- `scripts/configure-hosting.ps1` accepts the direct Neon URL in a hidden prompt and stores it with a generated Laravel key in the ignored `.qurve-hosting.xml` file, encrypted to the current Windows account.
- The combined image runs Apache and Reverb together. To enable realtime on the existing service, set a dedicated `REVERB_APP_ID`, public `REVERB_APP_KEY`, private `REVERB_APP_SECRET`, `REVERB_HOST=127.0.0.1`, `REVERB_PORT=8080`, `REVERB_SCHEME=http`, `REVERB_ALLOWED_ORIGINS=latentlabs-qurve-api.onrender.com`, `BROADCAST_CONNECTION=reverb`, and `VITE_REVERB_APP_KEY` equal to the public app key. Render passes the Vite key as a Docker build argument. Do not put the private secret in a build argument or repository. The browser connects through the service's WSS proxy on port 443; staff authentication uses `/api/broadcasting/auth`. Polling still refreshes the board if a socket disconnects.
- Leave AI, Stripe, and Chapa credentials unset in the free demo. Cash collection is confirmed by staff. Online billing requires a separately verified Polar implementation.

## Repository layout

- backend/: Laravel API, models, migrations, events, and tests.
- frontend/: React customer, staff, and owner interfaces.
- .github/workflows/ci.yml: Linux backend tests and frontend build for pull requests.

No real customer data or payment credentials belong in this repository.
