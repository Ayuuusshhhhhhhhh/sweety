# Sweety — Blood Glucose Tracker

A full-stack blood glucose tracker built for the **Kenpath Junior Full Stack Developer – JavaScript & AI** assignment. Each user can record up to four readings per day and view daily, month-to-date, and previous-month reports.

## Features

- **Authentication:** Sign up, log in, and log out. Passwords are hashed with bcrypt; users can access only their own readings.
- **Readings:** Add, view, edit, and delete glucose readings for four slots: Morning (fasting), After breakfast, After lunch, and After dinner. The app validates required values, the 40–600 mg/dl integer range, duplicate slots, the four-readings-per-day limit, and future dates, with clear error messages.
- **Reports:** Daily, month-to-date, and entire previous-month reports for a selected date. Each displays the highest, lowest, and average reading (one decimal place) and the count; the daily report also lists readings by slot. Empty periods have a friendly empty state.
- **Bonus features:** Paginated readings, a Recharts trend chart, Docker Compose for PostgreSQL, and React Testing Library form tests.

**Stack:** React, TypeScript, Vite, Tailwind CSS, Node.js, Express, PostgreSQL (`pg`), Zod, JWT, bcryptjs, Vitest, and Supertest.

## Requirements

- Node.js **20.12+** and npm
- Docker Desktop **or** a local PostgreSQL server (14+)

## Install and set up the database

Clone the repository and install both the server and client dependencies:

```powershell
git clone https://github.com/Ayuuusshhhhhhhhh/sweety.git
cd sweety
npm install
Copy-Item server/.env.example server/.env
```

Edit `server/.env` and replace `JWT_SECRET` with a strong random value. To generate one:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Option A — Docker (recommended):**

```powershell
npm run db:up
npm run migrate
npm run seed
```

Docker starts PostgreSQL on port **5432** with development database `sweety` and isolated test database `sweety_test`. The example connection strings already match this setup.

**Option B — Local PostgreSQL:** Create the user and databases, then set the connection strings in `server/.env` to match your installation:

```sql
CREATE ROLE sweety LOGIN PASSWORD 'sweety';
CREATE DATABASE sweety OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

Then run:

```powershell
npm run migrate
npm run seed
```

The migration creates the tables and constraints. The seed script creates a demo user and synthetic readings; it can be run again without duplicating readings.

## Environment variables

Copy `server/.env.example` to `server/.env`; do not commit the real `.env` file.

| Server variable | Purpose |
| --- | --- |
| `PORT` | API port (default `4000`) |
| `DATABASE_URL` | Development PostgreSQL connection |
| `TEST_DATABASE_URL` | Isolated test database connection; database name must end with `_test` |
| `JWT_SECRET` | Required secret for signing authentication tokens |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |
| `CLIENT_ORIGIN` | Allowed frontend origin (default `http://localhost:5173`) |
| `APP_TIMEZONE` | Time zone used to validate future dates (default `Asia/Kolkata`) |

The frontend optionally uses `client/.env`, created from `client/.env.example`:

| Client variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL (default `/api`, proxied to Express in development) |

## Run the server and client

Start both development servers from the repository root:

```powershell
npm run dev
```

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:4000

To run them independently in separate terminals:

```powershell
npm run dev:server
npm run dev:client
```

To build both applications:

```powershell
npm run build
```

## Run tests

Ensure PostgreSQL is running, then execute:

```powershell
npm test
npm run typecheck
```

Or run the test suites separately:

```powershell
npm run test:server
npm run test:client
```

Server tests use `sweety_test` and refuse to run against a database whose name does not end in `_test`. Tests cover authentication, ownership, reading validation and conflicts, report date boundaries, and frontend form behavior. At the time of submission, **51 server tests and 25 client tests** passed.

## Demo user

After `npm run seed`:

- **Email:** `demo@sweety.app`
- **Password:** `Demo@1234`

These are local demo credentials, not a hosted account.

## Screenshots

Screenshots of the app can be attached to the assignment submission. Suggested captures are the login page, dashboard with reports, add/edit reading form, and mobile layout.

## Notes

**Assumptions**

- “Monthly” refers to the **entire previous calendar month**, not the selected month.
- Only four predefined slots are available per day. The PostgreSQL `UNIQUE (user_id, reading_date, time_slot)` constraint prevents duplicate slots, including concurrent inserts.
- Future dates are rejected for readings; report selections can show empty periods.
- Dates remain `YYYY-MM-DD` values. The server uses `APP_TIMEZONE` for its definition of today.
- Glucose readings must be whole numbers. This app records and summarizes values; it does not interpret them medically.

**Improvements with more time**

- More end-to-end browser tests and CI.
- Secure httpOnly-cookie sessions and password recovery.
- Per-user time zones and optional CSV export.
