# Qurve

Qurve is a highly dynamic, AI-powered interactive restaurant menu platform. It eliminates physical menus by using the Gemini Vision API to instantly convert photos of menus into digital databases. Customers order and pay seamlessly by scanning a QR code, while kitchen staff track orders in real-time.

## Tech Stack
* **Backend:** Laravel 11, Laravel Reverb (WebSockets), Sanctum (Auth)
* **Frontend:** React 18, Vite, TypeScript, Tailwind CSS v4, Zustand, shadcn/ui
* **AI:** Google Gemini 1.5 Flash (Vision API)
* **Payments:** Stripe (International), Chapa (Ethiopian)
* **Realtime:** Laravel Echo

## Quick Start (Local Development)

### 1. Backend Setup
```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
# Configure DB credentials in .env (MySQL/SQLite)
php artisan migrate --seed
```

Configure your `.env` keys:
* `GEMINI_API_KEY=your_key`
* `STRIPE_SECRET=your_key`
* `CHAPA_SECRET_KEY=your_key`

**Start the Backend & Reverb WebSocket Server:**
```bash
php artisan serve
php artisan reverb:start
```

### 2. Frontend Setup
```bash
cd frontend
npm install
```

Make sure `frontend/.env` has:
```
VITE_API_URL=http://localhost:8000/api
VITE_REVERB_APP_KEY=your_reverb_key
VITE_REVERB_HOST=localhost
VITE_REVERB_PORT=8080
VITE_REVERB_SCHEME=http
```

**Start the Frontend:**
```bash
npm run dev
```

## Architecture Notes
- The application uses a decoupled SPA architecture. Authentication uses token-based Laravel Sanctum (`HasApiTokens`).
- Reverb broadcasting requires passing the token explicitly to the `authEndpoint` inside `frontend/src/lib/echo.ts`.
- Customers use an anonymous `session_token` stored in `localStorage` to place and track their orders without creating an account.
