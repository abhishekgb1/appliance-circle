# Appliance Circle Version 2 — VS Code setup

## Requirements
- Node.js 20+
- pnpm 9+ (`npm i -g pnpm`)
- MySQL 8 (MariaDB 10.11+ also works)

## Setup
1. Open this folder in VS Code and run `pnpm install` in its terminal.
2. Create a MySQL 8 database named `appliance_circle`.
3. Copy `.env.local.example` to `.env` in this folder. Set `DATABASE_URL`, a private `ADMIN_PASSWORD`, and the local origins. The supplied admin email is prefilled. The password is intentionally blank and is never included in the project ZIP.
4. Create/update the database tables with `pnpm --filter @workspace/db run push`.
5. In terminal 1, run `pnpm --filter @workspace/api-server run dev` (API at port 8080).
6. In terminal 2, run `pnpm --filter @workspace/appliance-circle run dev` (website at port 5173).
7. Open http://localhost:5173. Sign in at `/login`; create customer accounts at `/signup`.

Demo bookings, plans, technicians and plumbers are seeded on the first API read. The 30 booking rows in the supplied source are explicitly synthetic demo records. The original Version 1 ZIP contains raw MySQL `.ibd` files but no SQL/CSV export; they were not imported as verified real customers. Export the real customer records from the source MySQL database and import them into the new database before live use.

The admin account is created or refreshed on first sign-in from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Keep `.env` private; change the password before deployment. Admin-only dashboard and task-management API calls require a signed-in admin session.
The workspace Vite config reads environment values from the project root. Changing `VITE_*` values needs a restart of the website terminal.

The UPI payment QR is at `artifacts/appliance-circle/public/upi-payment-qr.jpeg`.
