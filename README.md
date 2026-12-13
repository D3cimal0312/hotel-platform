# Harbour Stay — Hotel Booking Platform

A full-stack hotel booking and enquiry platform for a fictional group of 14 boutique
hotels in Mumbai. Guests can search rooms, book stays and manage reservations; staff
manage rooms and reservations for their hotel; admins manage everything and see
occupancy, ADR and RevPAR analytics.

- **Front end:** React 19 + Vite (SPA)
- **API:** Node.js + Express 5
- **Database:** PostgreSQL
- **Auth:** JWT access tokens + rotating refresh tokens, role-based access

---

## Live Demo

| Service | URL |
| ------- | --- |
| Front end | https://hotel-platform-cyan.vercel.app |
| API | _update with your Render URL_ (`https://<your-api>.onrender.com`) |

> Live links depend on the current deploys. If a page is blank after a deploy, hard-refresh to drop the cached bundle.

---

## Features

**Guests**
- Browse hotels and rooms, search by hotel, room type, guests, price range and dates
- Sign up / log in with secure JWT sessions
- Book a stay with server-calculated pricing (no client-supplied prices)
- View and cancel upcoming bookings
- Prices shown in both **INR and USD** (rate from `USD_INR`)

**Staff (employee)**
- Scoped to their own hotel (enforced from the token, not the URL)
- Manage rooms and upload/remove photos
- Create walk-in bookings and advance status (check-in / check-out)

**Admin**
- Full access across all hotels
- Create/update/delete hotels and rooms
- User management, including role and hotel assignment
- Dashboard with **occupancy rate, ADR and RevPAR**, per hotel and totals

**Platform**
- Zod validation on the client and the server
- Consistent JSON errors, rate limiting, Helmet, CORS allow-list
- Structured JSON event logging
- Room image uploads via Cloudinary (or local disk in development)

---

## Tech Stack

| Layer | Technology |
| ----- | ---------- |
| UI | React 19, React Router 7, Vite 8, Zod |
| API | Node.js (>= 20), Express 5 |
| Database | PostgreSQL, `node-pg-migrate` |
| Auth | `jsonwebtoken`, `bcryptjs`, one-time refresh tokens |
| Uploads | Cloudinary / local `uploads/` |
| Security | Helmet, CORS allow-list, `express-rate-limit` |
| Tests | `node:test`, `supertest` |
| Deploy | Vercel (front end), Render (API) |

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (React SPA)"]
    UI["Pages / Components"]
    API["api.js (fetch + refresh)"]
  end
  subgraph Hosting["Vercel"]
    V["Static build"]
  end
  subgraph Server["Render — Node/Express API"]
    APP["app.js"]
    AUTH["/api/auth"]
    ADM["/api/admin"]
    PROP["/api/properties"]
    ROOMS["/api/rooms"]
    BOOK["/api/bookings"]
    DASH["/api/dashboard"]
  end
  DB[("PostgreSQL")]
  UI --> API
  V -. serves .-> UI
  API -->|HTTPS + Bearer JWT| APP
  APP --> AUTH & ADM & PROP & ROOMS & BOOK & DASH
  AUTH & ADM & PROP & ROOMS & BOOK & DASH --> DB
```

Request lifecycle: verify JWT → enforce role/hotel scope → validate body/query with
Zod → run parameterised SQL in a service → return JSON, with every error routed through
one error handler.

---

## Repository Structure

```
hotel-platform/
├── backend/
│   ├── migrations/            # PostgreSQL schema
│   ├── scripts/               # ops helpers (create-user, reset-password, ...)
│   ├── src/
│   │   ├── app.js             # Express wiring
│   │   ├── auth/              # register / login / refresh / logout
│   │   ├── admin/             # admin user management
│   │   ├── properties/        # hotel CRUD
│   │   ├── rooms/             # room CRUD, search, image uploads
│   │   ├── bookings/          # reservations + status transitions
│   │   ├── dashboard/         # occupancy / ADR / RevPAR
│   │   ├── cleaning/          # messy-data normalisation
│   │   └── middleware/        # auth, rbac, validation, rate limit, errors
│   └── tests/
├── frontend/
│   ├── src/
│   │   ├── pages/             # guest + staff pages
│   │   ├── components/        # Layout, Field, Pager, RoomImage, ...
│   │   ├── api.js             # HTTP client + token refresh
│   │   └── schemas.js         # client validation
│   └── tests/
├── render.yaml
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js >= 20
- pnpm
- PostgreSQL database

### 1. Backend

```bash
cd backend
cp .env.example .env          # fill in DATABASE_URL, JWT_SECRET, CORS_ORIGIN
pnpm install
pnpm migrate up               # create the schema
pnpm dev                      # http://localhost:4000
```

Create an initial admin/employee account:

```bash
pnpm create-user
```

### 2. Front end

```bash
cd frontend
pnpm install
pnpm dev                      # http://localhost:5173
```

In development the Vite dev server proxies `/api` and `/uploads` to
`http://localhost:4000`, so no extra config is needed.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
| -------- | :------: | ----------- |
| `DATABASE_URL` | yes | PostgreSQL connection string (`sslmode=require` in production) |
| `JWT_SECRET` | yes | ≥ 32 characters, signs access tokens |
| `CORS_ORIGIN` | yes | Comma-separated allowed front-end origins |
| `USD_INR` | no | USD→INR exchange rate for conversion and price display (default `83`) |
| `CLOUDINARY_URL` | no | Enables Cloudinary storage; otherwise images go to `uploads/` |
| `PORT` | no | API port (default `4000`) |
| `BCRYPT_COST` | no | Password hashing cost (default 12) |
| `AUTH_RATE_LIMIT` | no | Login/register attempts per 15 min per IP |
| `DB_POOL_MAX` | no | Max Postgres pool size (default 5) |

### Front end (`frontend/.env`)

| Variable | Required | Description |
| -------- | :------: | ----------- |
| `VITE_API_URL` | production | Base URL of the deployed API |
| `VITE_USD_INR` | no | Optional build-time override of the display exchange rate |

Only `*.env.example` files are committed. Never commit real secrets.

---

## Database

The schema lives in `backend/migrations/`. Highlights:

- `users` with `role ∈ user, employee, admin`; employees must have a hotel and other
  roles must not (enforced by a check constraint).
- `rooms` with `type ∈ Standard, Superior, Deluxe, Suite` and `rate_inr`.
- `bookings` with parameterised prices and an exclusion constraint that prevents
  overlapping stays for the same room (returns **409** on conflict).
- `refresh_tokens` stored as SHA-256 hashes, one-time use, rotated on refresh.
- Dates stored as `date` and returned as plain `YYYY-MM-DD` to avoid timezone drift.

> The `package.json` references a `seed` script for loading the demo dataset. The
> committed seed loader is a work in progress; populate data via `create-user` and the
> API in the meantime.

---

## Roles

| Capability | Guest | Employee | Admin |
| ---------- | :---: | :------: | :---: |
| Browse / search | ✅ | ✅ | ✅ |
| Book a room | ✅ | ✅ (walk-in) | ✅ |
| Cancel own booking | ✅ | ✅ | ✅ |
| Check-in / check-out | ❌ | ✅ (own hotel) | ✅ (all) |
| Manage rooms + photos | ❌ | ✅ (own hotel) | ✅ (all) |
| Manage hotels | ❌ | ❌ | ✅ |
| Manage users | ❌ | ❌ | ✅ |
| Dashboard KPIs | ❌ | ✅ (own hotel) | ✅ (all) |

Scope comes from the JWT, so an employee cannot widen their view via query params.

---

## API Overview

All protected routes expect `Authorization: Bearer <accessToken>`.

| Area | Routes |
| ---- | ------ |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Hotels | `GET /api/properties`, `GET /api/properties/:id`, `POST /api/properties`, `PATCH /api/properties/:id`, `DELETE /api/properties/:id` |
| Rooms | `GET /api/rooms`, `GET /api/rooms/:id`, `POST /api/rooms`, `PATCH /api/rooms/:id`, `DELETE /api/rooms/:id`, `POST/DELETE /api/rooms/:id/image` |
| Bookings | `GET /api/bookings`, `GET /api/bookings/:id`, `POST /api/bookings`, `PATCH /api/bookings/:id` |
| Admin users | `GET/POST /api/admin/users`, `PATCH /api/admin/users/:id` |
| Dashboard | `GET /api/dashboard?from=&to=&propertyId=` |
| Utility | `GET /health`, `GET /health/db`, `GET /api/config` |

Room search query: `propertyId`, `type`, `minRate`, `maxRate`, `minCapacity`,
`checkIn`, `checkOut`, `page`, `pageSize`.

Error response:

```json
{
  "error": "Validation failed",
  "details": [{ "field": "checkOut", "message": "checkOut must be after checkIn" }]
}
```

Every module validates input with Zod schemas in `backend/src/**/schemas.js`; check
those files for the exact field rules.

---

## Testing & Linting

```bash
pnpm --dir backend test        # API + unit tests (node:test + supertest)
pnpm --dir frontend test       # front-end unit tests
pnpm --dir backend lint        # ESLint
pnpm --dir frontend build      # production build check
```

Tests cover auth flows, role scoping, validation, CRUD, image handling, dashboard
math, security headers and messy-data cleaning.

---

## Deployment

### Front end — Vercel

- Root directory: `frontend`
- Build command: `pnpm build`
- Output: `dist`
- Environment: set `VITE_API_URL` to the API URL
- `frontend/vercel.json` adds SPA rewrites and security headers

### Backend — Render

`render.yaml` defines the `hotel-api` web service:

- Root directory: `backend`
- Build: `pnpm install --frozen-lockfile && pnpm migrate up`
- Start: `pnpm start`
- Health check: `/health`

Set `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `USD_INR`, and optionally
`CLOUDINARY_URL` in the Render dashboard.

---

## Security Notes

- Passwords hashed with bcrypt; failed logins use a dummy hash to avoid user enumeration.
- Access tokens short-lived; refresh tokens hashed, one-time use, rotated, and revoked
  on role/hotel changes.
- Login/register/refresh are rate-limited; CORS is an explicit allow-list; Helmet adds
  security headers.
- Uploads are type/size validated and stored under random names; path traversal is
  blocked.
- SQL is fully parameterised.
- Production startup refuses unsafe configuration (missing DB TLS, wildcard CORS, etc.).

---

## Roadmap

- [ ] Seed loader for the 14-property demo dataset
- [ ] GitHub Actions CI (tests + lint on every push)
- [ ] OpenAPI/Swagger specification
- [ ] Email notifications for bookings and status changes
- [ ] Background job queue for emails and image processing
- [ ] Performance pass on the live URL (code-splitting, image sizing)

---

## License

ISC
