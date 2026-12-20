# Spice Villa — Backend API Server

REST API backend for **Spice Villa**, built with Express 5 and PostgreSQL.

## Overview

Handles authentication, menu and price management, online and dine-in orders (with server-side price recalculation and cancellation reasons), table reservations with overlap protection and QR code generation, walk-in seating, billing with deposit deduction, and background jobs (hold expiry, no-show release, and 15-minute cleaning buffer).

## Tech Stack

- Node.js + Express 5
- PostgreSQL (`pg`) with `btree_gist` exclusion constraints
- Zod (request validation)
- JSON Web Tokens (`jsonwebtoken`) & `bcrypt`
- `qrcode` (server-side QR data URL generation)
- `helmet`, `cors`, `express-rate-limit`
- `dotenv`

## Installation

```bash
cd server
npm install
```

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string | `postgresql://postgres:your_password@localhost:5432/spice_villa` |
| `JWT_SECRET` | Yes | Secret key used to sign/verify JWT tokens | Generate a long random hex string |
| `PORT` | No | API server port (default `5000`) | `5000` |
| `CLIENT_ORIGIN` | No | Allowed CORS origin (default `http://localhost:5173`) | `http://localhost:5173` |

## Database Setup

1. Create a PostgreSQL database (e.g. `spice_villa`).
2. Apply the schema and seed data:

```bash
psql "$DATABASE_URL" -f db/schema.sql
psql "$DATABASE_URL" -f db/seed.sql
```

`db/seed.sql` is idempotent and safe to rerun without creating duplicate records. It seeds:
- Roles (`admin`, `receptionist`)
- Initial admin user (`malyka@spicevilla.pk` / `password123`)
- Dining areas (`Indoor`, `Outdoor`) and 12 tables (`IN-01`–`IN-06`, `OUT-01`–`OUT-06`)
- Menu categories and 7 menu items

If upgrading an existing database created before `SV-10`, add the order cancellation columns:

```sql
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS cancel_reason character varying(200),
  ADD COLUMN IF NOT EXISTS cancelled_at timestamp with time zone;
```

## Starting the Server

```bash
npm run dev    # Start with nodemon (auto-reload)
npm start      # Start with node src/server.js
```

Health check: `GET http://localhost:5000/api/health`

## Folder Structure

```text
server/
├── db/
│   ├── schema.sql      # Cleaned PostgreSQL schema
│   └── seed.sql        # Idempotent initial seed data
└── src/
    ├── config/         # env.js (load & validate env), db.js (pg Pool)
    ├── controllers/    # HTTP request/response handlers
    ├── jobs/           # cleaningBuffer.js, holdExpiry.js, noShow.js
    ├── middleware/     # auth.js, requireRole.js, validate.js, rateLimit.js, errorHandler.js
    ├── repositories/   # Parameterized PostgreSQL query modules
    ├── routes/         # Express routers with Zod validation schemas
    ├── services/       # Transactional business logic (orders, reservations, billing)
    ├── utils/          # bookingRef.js, qr.js
    ├── app.js          # Express app configuration
    └── server.js       # Entry point & background job startup
```
