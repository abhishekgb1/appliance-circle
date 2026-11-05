# Appliance Circle V2

## What's new

- First booking plan offer: configurable 10% discount, capped at â‚¹300 by default. It applies to the first plan purchase for an email address.
- Appliance protection quote request attached to repair bookings. This collects interest only; an insurer and policy terms must be configured before any coverage is sold.
- Appliance book and maintenance reminders stored in the visitor's browser.
- Razorpay hosted checkout for booking plans, with order creation and payment verification on the API server.
- Google Analytics 4 is configurable at build time. The app emits booking, plan, appliance-list, and reminder events.

## Configure locally

Copy `.env.example` values into the hosting provider settings. Use Razorpay test keys first. Never put `RAZORPAY_KEY_SECRET` in a `VITE_` variable or in frontend code.

For the frontend, set `VITE_API_BASE_URL` to the deployed API origin and `VITE_GA_MEASUREMENT_ID` to the GA4 measurement ID. For the API, set `DATABASE_URL`, `CORS_ORIGIN`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and the admin credentials. Discount settings can be changed with `FIRST_CUSTOMER_DISCOUNT_PERCENT` and `FIRST_CUSTOMER_DISCOUNT_CAP_INR`.

## Deploy

The repository's `render.yaml` defines a Render API web service that also serves the built Vite frontend from the same origin. Create a Neon PostgreSQL project, copy its pooled connection string into Render's `DATABASE_URL`, set `DATABASE_SSL=true`, and run `pnpm --filter @workspace/db run push` once with that same connection string to create the tables. This PostgreSQL database starts empty; existing MySQL data is not copied automatically. After changing dependencies, run `pnpm install` and commit the updated lockfile before deploying. Customer sign-up and login work without administrator or payment credentials. To enable administrator login later, add `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` as API secrets. To enable plan checkout, add Razorpay test keys first, and configure Razorpay's allowed website and webhook settings before switching to live keys.

The actual deployment still needs access to the user's Render, database, Razorpay, and Google Analytics accounts.

## A/B testing later

After deployment has stable traffic, define one hypothesis and one primary conversion metric (for example, booking form completion). Then add a persistent randomized variant assignment and send the variant with the existing GA4 events. Keep the offer, checkout, and service flow identical between variants unless that is the stated experiment. Do not begin the experiment until the live GA4 property and consent requirements are confirmed.

## Notes

- The first customer discount is applied to booking plan checkout, not a repair invoice. The project currently has no repair invoice payment flow.
- Appliance protection is a quote-interest capture only. Do not represent it as active insurance until an insurer, eligibility rules, policy documents, pricing, and claims process are in place.
- Browser appliance records and reminders are local to one browser and do not trigger notifications.
