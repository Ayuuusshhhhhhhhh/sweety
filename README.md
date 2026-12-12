# Sweety · Blood Glucose Tracker

Sweety is a full-stack web app for logging blood glucose readings and viewing simple reports. Each user can record up to four readings per day, one for each fixed time slot. The dashboard shows daily, month-to-date and previous-month statistics, plus a trend chart.

It was built for the Kenpath Junior Full Stack Developer (JavaScript & AI) assignment.

> Sweety records values and calculates statistics. It does not give medical advice or interpret readings.

## Features

- **Accounts:** registration, login, logout and session restore. Passwords are hashed with bcrypt and sessions use JWTs. Login and registration are rate-limited.
- **Readings (CRUD):** each reading has a date, a time slot and a whole-number value in mg/dl:
  - Time slots: Morning (fasting), After breakfast, After lunch, After dinner.
  - One reading per slot per day, so at most four per day. PostgreSQL enforces this, so concurrent requests can't get around it.
  - Values must be whole numbers from 40 to 600, and dates cannot be in the future.
  - The same validation messages appear on the frontend and the backend.
- **Reports** for a chosen date:
  - **Daily:** that date only, with the reading for each slot.
  - **Month-to-date:** from the 1st of that month through the chosen date.
  - **Monthly:** the whole previous calendar month.
  - Each report shows the highest and lowest reading, the average (one decimal place) and the reading count. PostgreSQL calculates all of them.
- **Dashboard:** personalized greeting, date picker, report tabs and statistic cards. It also has a monthly trend line chart and a paginated reading list with add, edit and delete. An add/edit modal shows which slots are free or taken, and deleting asks for confirmation. Empty, loading and error states are handled, and the layout works on mobile.

### Bonus features

1. Pagination on `GET /api/readings` (`page`, `limit`).
2. Monthly line chart (Recharts): daily average, highest and lowest.
3. Docker Compose setup for PostgreSQL.
4. Frontend reading-form tests (React Testing Library).

## Technology stack

| Layer    | Tools |
| -------- | ----- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts |
| Backend  | Node.js, Express 5, TypeScript, Zod, `pg` (parameterized SQL), JWT, bcrypt (`bcryptjs`), Helmet, express-rate-limit |
| Database | PostgreSQL 16 |
| Testing  | Vitest, Supertest, React Testing Library, jsdom |

## Architecture

```
sweety/
├── docker-compose.yml        PostgreSQL 16 (dev database + sweety_test)
├── package.json              npm workspaces and root scripts
├── server/
│   ├── src/
│   │   ├── routes/           URL → controller mapping, auth and rate limiting
│   │   ├── controllers/      Parse the request, call a service, send the response
│   │   ├── services/         Business rules and SQL (auth, readings, reports)
│   │   ├── middleware/       JWT auth, Zod parsing helper, error handler
│   │   ├── validation/       Zod schemas
│   │   ├── db/               pg pool, migration runner, SQL migrations, seed
│   │   └── utils/            Date-only helpers, slot definitions, error types
│   └── tests/                Supertest API tests against a separate test database
└── client/
    └── src/
        ├── auth/             Auth context (token storage, session restore)
        ├── pages/            Login/Register, Dashboard
        ├── components/       ReadingForm, Modal, StatCards, TrendChart, ...
        └── lib/              API client, validation, slots, date helpers
```

The API returns `{ "data": ... }` on success. Errors look like `{ "error": { "code", "message", "fields?" } }`. A single error handler maps validation failures to 400, auth failures to 401, missing resources to 404 and conflicts to 409. Anything unexpected becomes a 500 that doesn't expose internal details.

## Prerequisites

- Node.js 20.12 or later (developed on Node 24) and npm.
- Docker Desktop, or a local PostgreSQL 14+ server.

## Installation

```powershell
git clone <repo-url> sweety
cd sweety
npm install
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env   # optional; defaults work
```

Edit `server/.env` and set `JWT_SECRET` to a long random value:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## PostgreSQL setup

**With Docker (recommended):**

```powershell
npm run db:up      # starts postgres:16 on localhost:5432, user/password sweety/sweety
```

The container's init script creates the `sweety` database (development) and the `sweety_test` database (tests only).

**Without Docker:** create a role and both databases, then update the URLs in `server/.env`:

```sql
CREATE ROLE sweety LOGIN PASSWORD 'sweety';
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

## Environment variables

`server/.env`:

| Variable            | Purpose | Default in example |
| ------------------- | ------- | ------------------ |
| `PORT`              | API port | `4000` |
| `DATABASE_URL`      | Development database | `postgres://sweety:sweety@localhost:5432/sweety` |
| `TEST_DATABASE_URL` | Test database. The name must end in `_test` | `postgres://sweety:sweety@localhost:5432/sweety_test` |
| `JWT_SECRET`        | Secret for signing JWTs (required) | — |
| `JWT_EXPIRES_IN`    | Token lifetime | `7d` |
| `CLIENT_ORIGIN`     | Origin allowed by CORS | `http://localhost:5173` |
| `APP_TIMEZONE`      | IANA time zone that defines "today" on the server | `Asia/Kolkata` |

`client/.env`:

| Variable       | Purpose | Default |
| -------------- | ------- | ------- |
| `VITE_API_URL` | API base URL | `/api` (the Vite dev server proxies it to port 4000) |

## Migrations and seed data

```powershell
npm run migrate    # applies server/src/db/migrations/*.sql that haven't been applied yet
npm run seed       # creates or updates the demo user and synthetic readings
```

The seed is idempotent. It upserts the demo user and its readings, so running it again never creates duplicates. The seeded readings run from the 1st of the previous month through today. They are synthetic values from a deterministic generator, and about 15% of slots are left empty on purpose.

## Running the app

```powershell
npm run dev        # API on http://localhost:4000 and the web app on http://localhost:5173
```

To run them separately, use `npm run dev:server` and `npm run dev:client`.

Production build:

```powershell
npm run build      # compiles server to server/dist and client to client/dist
npm start          # runs the compiled API (serve client/dist with any static host)
```

## Tests

```powershell
npm run db:up      # tests need PostgreSQL
npm test           # server (Vitest + Supertest), then client (Vitest + RTL)
npm run typecheck
```

Server tests run only against `TEST_DATABASE_URL`. The suite refuses to start unless that database's name ends in `_test`. It creates the test database if it's missing, runs the migrations, and truncates tables between tests. Development data is never touched.

The tests cover the following:

- Registration and login, including duplicate and case-insensitive emails and wrong credentials.
- Session restore and unauthenticated access to every protected route.
- User isolation for readings and reports.
- Reading CRUD, glucose values (missing, decimal, string, 39/40/600/601), invalid slots and impossible dates.
- Future dates, duplicate slots, the four-per-day limit and concurrent duplicate submissions.
- Edit conflict rules.
- Daily, month-to-date and previous-month reports, average rounding and empty reports.
- January→December and leap-year boundaries, and time-zone-aware "today".
- Frontend form validation and occupied-slot handling.

## Demo credentials

After running `npm run seed`:

- **Email:** `demo@sweety.app`
- **Password:** `Demo@1234`

These credentials only exist after you run the seed. They are not real.

## API overview

All routes are under `/api`. Every route except register and login needs `Authorization: Bearer <token>`.

| Method | Path | Description |
| ------ | ---- | ----------- |
| POST   | `/auth/register` | `{ name, email, password }` → `201 { data: { user, token } }` |
| POST   | `/auth/login` | `{ email, password }` → `{ data: { user, token } }` |
| GET    | `/auth/me` | Current user |
| GET    | `/readings` | Query: `page` (default 1), `limit` (default 20, max 100), `from`, `to` (YYYY-MM-DD), `order` (`asc`\|`desc`). Returns `{ data, pagination }` |
| GET    | `/readings/:id` | One reading |
| POST   | `/readings` | `{ reading_date, time_slot, glucose_value }` → `201` |
| PATCH  | `/readings/:id` | Any subset of those fields |
| DELETE | `/readings/:id` | `204` |
| GET    | `/reports?date=YYYY-MM-DD` | `{ daily, monthToDate, monthly }`. Each has `range`, `stats` (`count`, `highest`, `lowest`, `average`), plus `readings` (daily) or `trend` (per-day aggregates) |
| GET    | `/health` | Liveness check |

`time_slot` is one of `morning_fasting`, `after_breakfast`, `after_lunch`, `after_dinner`. Responses include a readable `slot_label`.

Readings that belong to another user return `404`, the same as readings that don't exist.

## Database design

**users:** `id`, `name`, `email` (unique), `password_hash`, `created_at`.

- A CHECK constraint keeps `email` lowercase and trimmed, so the unique constraint is effectively case-insensitive.

**readings:** `id`, `user_id` → `users(id)` (`ON DELETE CASCADE`), `reading_date DATE`, `time_slot`, `glucose_value INTEGER`, `created_at`, `updated_at`. Every column is `NOT NULL`. Constraints:

- `CHECK (time_slot IN (...four slots...))`
- `CHECK (glucose_value BETWEEN 40 AND 600)`
- `UNIQUE (user_id, reading_date, time_slot)`. Only four slots exist, so this caps a day at four readings at the database level, including under concurrent inserts. Its index also serves the per-user date-range queries used by the list and reports.

How the API handles conflicts:

- The service checks first so it can return a specific message: the four-per-day limit, or "You already have an After lunch reading for this date."
- If a concurrent request wins the race, the insert hits the unique constraint (`23505`). The service catches it and maps it to the same messages instead of a 500.
- When editing, both checks ignore the reading being edited.

## Dates and "today"

- `DATE` columns are returned from `pg` as raw `YYYY-MM-DD` strings, never converted to JS `Date` objects. Date arithmetic for report ranges (month starts, previous month, leap years) works on integer year/month/day parts. Values can't shift a day through UTC conversion.
- **Today, on the server:** the calendar date in `APP_TIMEZONE` (default `Asia/Kolkata`). The server uses it to reject future dates, and it is the authoritative check.
- **Today, in the browser:** the browser's local calendar date. It is used as the default report date and as the date picker's maximum.
- If the browser and `APP_TIMEZONE` are in different time zones, the two "todays" can differ for a few hours around midnight. In that case the server's answer wins and the form shows its message.

## Screenshots

No screenshots are committed yet. To capture them, run `npm run db:up`, `npm run migrate`, `npm run seed` and `npm run dev`. Then sign in with the demo account and save images of these screens to `docs/screenshots/`:

- Login
- Dashboard (desktop)
- Dashboard (mobile)
- Add reading modal

## Notes

### Assumptions

- "Monthly" means the full calendar month before the selected date's month, as in the brief's example.
- Report dates may be in the future (they just show an empty state). Only readings are blocked from future dates.
- Glucose values must arrive as JSON numbers. The API rejects numeric strings such as `"120"` so the contract stays strict.
- `bcryptjs` (a pure-JS implementation of bcrypt) is used instead of the native `bcrypt` package. The hash format is the same and Windows needs no native build tools.

### Trade-offs

- The JWT is stored in `localStorage`, which keeps the SPA and API simple. An httpOnly cookie with CSRF protection would hold up better against XSS.
- Logout is client-side (the token is discarded). Tokens stay valid until they expire because there is no server-side revocation list.
- The rate limiter keeps counts in memory, which is fine for a single instance. Several instances would need a shared store.
- The slot definitions and validation messages are duplicated in `server/` and `client/` rather than kept in a shared package. This keeps the build setup simple.

### Improvements with more time

- httpOnly cookie sessions with refresh tokens, plus password reset.
- Per-user time zone stored on the profile.
- End-to-end tests (Playwright) and CI.
- Export to CSV/PDF, plus an optional note on each reading.
- Serving the built client from Express, or deploying both with a Dockerfile.
