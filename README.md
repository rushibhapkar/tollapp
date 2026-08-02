# FASTag Toll Calculator

A Next.js app that calculates real toll costs between two locations in India (via the [TollGuru](https://tollguru.com) API), generates a downloadable FASTag-style PDF statement, and includes a simple login + admin credit system that charges ₹50 per PDF download.

## Features

- **Toll calculation** — enter a From/To route and vehicle type to get total toll cost, distance, duration, and a per-plaza breakdown (name, highway, state, amount) from the TollGuru API.
- **PDF statement export** — generates a bank-statement-style PDF of the trip's toll transactions, with logos, route details, and a computed closing balance.
- **Mock mode** — a `MOCK_TOLL_DATA` flag returns saved sample data instead of calling TollGuru, so you can test the UI without using up API quota.
- **Login + sessions** — a login page gates access to the app via an `httpOnly` cookie, checked in `middleware.ts`.
- **Admin panel** — a hardcoded admin account can create user accounts and top up their credit balance, stored in a local JSON file.
- **Credit system** — each PDF download deducts ₹50 from the logged-in user's balance; downloads are blocked once balance is insufficient.

## Tech stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- `lucide-react` for icons
- `html2pdf.js` for PDF generation
- TollGuru Toll API for route/toll data
- JSON file storage for users (local/dev only — not persistent on serverless hosting)

## Project structure

```
my-app/
├── middleware.ts                          # Route protection: redirects to /login if not authenticated,
│                                           # restricts /admin to the admin account
├── data/
│   └── users.json                         # JSON "database" of created users (username, password, credits)
├── lib/
│   ├── auth.ts                            # Admin account constant + credit cost per download
│   └── users.ts                           # Server-side user CRUD: create, validate, add/deduct credit
├── app/
│   ├── page.tsx                           # Root route — renders the toll calculator
│   ├── login/
│   │   └── page.tsx                       # Login form (calls /api/auth/login)
│   ├── admin/
│   │   └── page.tsx                       # Admin dashboard — create users, add credit
│   └── api/
│       ├── toll/
│       │   ├── route.ts                   # Calls TollGuru (or returns mock data) — keeps API key server-side
│       │   └── mockData.ts                # Sample TollGuru-shaped response for MOCK_TOLL_DATA mode
│       ├── auth/
│       │   ├── login/route.ts             # Validates credentials, sets httpOnly session cookie
│       │   ├── logout/route.ts            # Clears the session cookie
│       │   └── me/route.ts                # Returns the current logged-in user + live credit balance
│       ├── admin/
│       │   ├── users/route.ts             # GET: list users · POST: create a user
│       │   └── credit/route.ts            # POST: add credit to a user
│       └── user/
│           └── deduct-credit/route.ts     # POST: deducts ₹50 from the logged-in user before a PDF download
├── components/
│   └── TollCalculator.tsx                 # Main UI: trip form, results, hidden PDF template, print handler
├── types/
│   └── html2pdf.d.ts                      # Type declarations for html2pdf.js (no official types exist)
└── .env.local                             # TOLLGURU_API_KEY, MOCK_TOLL_DATA (not committed)
```

## Environment variables

Create a `.env.local` file in the project root:

```
TOLLGURU_API_KEY=your_tollguru_api_key_here
MOCK_TOLL_DATA=true
```

Set `MOCK_TOLL_DATA=false` (or remove the line) to hit the real TollGuru API instead of sample data.

## Getting started

```bash
npm install
npm run dev
```

Visit `http://localhost:3000` — you'll be redirected to `/login`.

**Admin login** (hardcoded, defined in `lib/auth.ts`):
```
Email: admin@fastag.com
Password: admin123
```

From `/admin`, create additional user accounts and give them starting credit. Regular users log in at `/login` and land on the toll calculator at `/`.

## Known limitations

- `data/users.json` is written via the filesystem — this works locally but will **not persist** on serverless hosts (e.g. Vercel), since their filesystem is ephemeral/read-only in production. Swap `lib/users.ts` for a real database before deploying there.
- Passwords are stored in **plain text** in `data/users.json`. This is acceptable for local development only — hash passwords (e.g. with bcrypt) before any real users are involved.
- TollGuru does not always itemize per-plaza toll amounts for every route (some plazas may show `0`/unitemized even when the trip total is accurate) — the UI falls back to "Included in total" in that case. The route-level total (`route.costs.tag`) is the most reliable figure.
- Transaction ID and per-transaction closing balance in the generated PDF are **computed/dummy values for testing**, not real bank data — no toll API has access to actual FASTag bank ledger data.