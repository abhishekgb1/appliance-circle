# Appliance Circle

Appliance Circle is a home-services marketplace where homeowners book trusted appliance technicians or plumbers and the operator earns from repair commissions. Customers can purchase monthly or annual booking plans through UPI.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/appliance-circle/src/pages/` — homeowner booking, operations, plans, and technician screens
- `artifacts/appliance-circle/src/components/app-shell.tsx` — shared navigation, status, and page primitives
- `artifacts/api-server/src/routes/appliance-circle.ts` — marketplace API routes and demo seed data
- `lib/db/src/schema/` — PostgreSQL tables for bookings, technicians, booking plans, and plan activations
- `lib/api-spec/openapi.yaml` — source of truth for the generated API client and validation schemas
- `artifacts/appliance-circle/src/index.css` — shared visual theme and responsive styles

## Architecture decisions

- The platform revenue model is a 15% commission on completed repairs; booking plans are customer access fees, not platform subscription earnings.
- Booking plans are ₹99/month or ₹3,000/year and are activated after the customer pays through the displayed UPI QR code.
- API contracts are defined in OpenAPI first; the frontend uses generated React Query hooks.
- Demo data is seeded lazily on first API read so the product is immediately presentable without a separate seed command.

## Product

- Homeowners can submit appliance-repair or plumbing requests with service type, issue, address, date, and time window.
- Operators can review leads, monitor platform revenue, filter bookings, and update booking status.
- Customers can purchase a monthly or annual booking plan and then book appliance or plumbing service.
- Operators can browse a searchable technician and plumber network with trades, specialties, ratings, and availability.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
