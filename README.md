# Appliance Circle â€” Version 2

Version 2 keeps the supplied React/Vite and Express/TypeScript workspace, booking workflow, technician directory, plans, sign-in and sign-up, and adds customer task allocation with status history. It is a separate project from Version 1.

## Features

- Sign-in/sign-up first, with responsive dark, blue-accented service and operations screens.
- Admin and customer sign-in with hashed passwords, server sessions, and role checks; operations and technician assignment are admin-only.
- Customer repair bookings linked to the signed-in account, with status and technician tracking on the customer dashboard.
- Admin booking and technician operations, service plans, customer signup, and WhatsApp insurance-information enquiries.
- Task assignment, deadlines, priority, progress states, and status history.
- Customers can only read or update tasks assigned to their own account.
- Customer search can be performed in the customer list endpoint (`GET /api/customers` is admin-only); task list and status filters are available in the task center.
- PostgreSQL persistence and environment-based admin setup.

## Version 1 and Version 2

| Version 1 | Version 2 |
|---|---|
| Service booking website and operations pages | Preserves the booking, technician, and plan workflows |
| Basic login and signup | Role-aware administrator and customer sessions |
| No customer task workflow | Assigned customer tasks, due dates, priority, status history |
| Source archive includes MySQL physical files | Adds task tables and a CSV customer import command |

## Requirements and local setup

Use Node.js 20+, pnpm 9+, and PostgreSQL 15+.

1. Open this folder in VS Code and run `pnpm install`.
2. Create a PostgreSQL database named `appliance_circle` and a database user with permission to create and update tables. Neon is the recommended hosted provider; use its pooled connection string and require SSL.
3. Copy `.env.local.example` to `.env` at the project root. Set `DATABASE_URL`, `ADMIN_EMAIL=abhishekgb644@gmail.com`, and a long unique `ADMIN_PASSWORD`. The password is read from the environment and is not stored in source.
4. Run `pnpm --filter @workspace/db run push` to create/update tables.
5. Start the API in one terminal with `pnpm --filter @workspace/api-server run dev`.
6. Start the website in another terminal with `pnpm --filter @workspace/appliance-circle run dev`.
7. Open `http://localhost:5173`. Sign in at `/login` or create a customer account at `/signup`. Customers can book repairs and track status/technician assignment at `/dashboard`; admin operations are at `/bookings`, with task allocation at `/tasks`.

Customer signup and sign-in require the API and PostgreSQL database to be running. During local development, the website proxies `/api` requests to `http://localhost:8080` by default (override with `API_PROXY_TARGET` if needed). Start PostgreSQL, run the database push step above, then start the API and website. For a separately hosted API, set `VITE_API_BASE_URL` to its URL in the project-root `.env` before starting/building the website.

## Importing the Version 1 customers

The Version 1 ZIP contains a raw MySQL 8.0.46 data directory (`.local/mysql-data`) with `.ibd` tablespaces and binary logs. It does not contain a portable customer SQL/CSV export. The 30 rows previously embedded in the app were generated booking fixtures, and the imported subscription addresses used `.local`; they cannot be treated as verified customer accounts or as the requested 30 actual customer profiles. Version 2 no longer seeds or displays those fixtures, and removes their exact generated booking and subscription rows when its admin data initializes. It does not seed them as customer login accounts.

Export the real customer records from the running Version 1 MySQL server to UTF-8 CSV with a header row containing `name,email`; `phone` and `address` are optional. Then:

1. Back up the Version 2 database.
2. Run `pnpm --filter @workspace/db run push` to add the customer contact fields.
3. Run `pnpm --filter @workspace/api-server run import:customers -- C:\path\to\customers.csv`.
4. New accounts receive random one-time passwords in `imported-customer-credentials.csv` in the project directory. Deliver these directly to the customers through a secure channel and delete that credentials file after delivery. Matching email accounts are updated without changing their existing password.
5. Confirm imported records with the admin-only `GET /api/customers` endpoint or the task assignment customer selector.

This archive does not claim that the 30 real records have already been migrated: the supplied raw files were not a usable export. If the only copy of the database is the archive, restore its complete data directory using the same MySQL version in an isolated MySQL instance, then export the actual rows. Never point a new database server at the source folder.

## Admin and security

Set `ADMIN_PASSWORD` privately in `.env` before first login, or set a precomputed `ADMIN_PASSWORD_HASH`. Admin account creation/update happens on admin sign-in. `.env` is ignored by Git. Production must use HTTPS, a private database, a strong unique secret, and appropriate `CORS_ORIGIN` values. Configure Razorpay keys only when enabling payments.

## Tests and production

- Run automated checks: `pnpm test`
- Type-check: `pnpm typecheck`
- Build all workspaces: `pnpm build`
- Build the production website: `pnpm --filter @workspace/appliance-circle run build`

Deployment examples are in `V2-DEPLOYMENT.md` and `render.yaml`. Deploy the API with a PostgreSQL service, deploy the Vite output from `artifacts/appliance-circle/dist`, set production environment variables, and set the frontend `VITE_API_BASE_URL` to the API URL before building. Run the database push command once during deployment.

## Known limits

The supplied archives do not provide a verified portable export of the 30 requested customer profiles. This deliverable includes an idempotent-by-email import path but cannot safely invent or claim those records. Imported accounts use temporary credentials; password reset and email delivery require an external email service and are not included. Production payment fulfillment also requires live provider configuration and verification.
