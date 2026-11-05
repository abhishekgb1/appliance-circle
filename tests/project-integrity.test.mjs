import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('database layer and customer importer use PostgreSQL', async () => {
  const database = await read('lib/db/src/index.ts');
  const config = await read('lib/db/drizzle.config.ts');
  const usersSchema = await read('lib/db/src/schema/users.ts');
  const importer = await read('artifacts/api-server/scripts/import-customers.mjs');
  assert.match(database, /drizzle-orm\/node-postgres/);
  assert.match(database, /connectionString: databaseUrl/);
  assert.match(config, /dialect: "postgresql"/);
  assert.match(usersSchema, /pgTable\("users"/);
  assert.match(importer, /new pg\.Pool/);
  assert.match(importer, /where email = \$1/i);
  assert.doesNotMatch(database + config + importer, /mysql2|mysqlTable|dialect: "mysql"/);
});

test('customer migration requires an actual CSV export and does not seed fixture accounts', async () => {
  const importer = await read('artifacts/api-server/scripts/import-customers.mjs');
  const routes = await read('artifacts/api-server/src/routes/appliance-circle.ts');
  const demoData = await read('artifacts/appliance-circle/src/lib/demo-data.ts');
  const bookingPage = await read('artifacts/appliance-circle/src/pages/bookings.tsx');
  assert.match(importer, /name,email/);
  assert.match(importer, /scryptSync/);
  assert.doesNotMatch(routes, /usersTable[^\n]*importedCustomers/);
  assert.doesNotMatch(routes, /const importedCustomers = \[/);
  assert.doesNotMatch(demoData, /demoBookings|const customers = \[/);
  assert.doesNotMatch(bookingPage, /demoBookings|demoDashboard|demo mode/);
});

test('backend no longer seeds sample customer bookings and removes existing exact fixtures', async () => {
  const routes = await read('artifacts/api-server/src/routes/appliance-circle.ts');
  const seedSection = routes.slice(routes.indexOf('async function ensureSeeded'), routes.indexOf('router.get("/dashboard-summary"'));
  assert.match(seedSection, /db\.delete\(bookingsTable\)\.where\(or\(/);
  assert.match(seedSection, /db\.delete\(subscriptionsTable\)\.where\(inArray\(/);
  assert.doesNotMatch(seedSection, /db\.insert\(bookingsTable\)/);
  assert.match(routes, /const legacySeededBookings = \[/);
  assert.match(seedSection, /legacySeededBookings\.map/);
  assert.match(seedSection, /legacyDemoCustomers\.map/);
});

test('task APIs include customer ownership checks and an admin assignment gate', async () => {
  const routes = await read('artifacts/api-server/src/routes/appliance-circle.ts');
  assert.match(routes, /router\.post\("\/tasks", requireAdmin/);
  assert.match(routes, /task\.customerId !== user\.id/);
  assert.match(routes, /router\.patch\("\/tasks\/:id", requireUser/);
  assert.match(routes, /taskHistoryTable/);
});

test('task center supports customer search, status filtering, and visible status history', async () => {
  const routes = await read('artifacts/api-server/src/routes/appliance-circle.ts');
  const taskPage = await read('artifacts/appliance-circle/src/pages/tasks.tsx');
  assert.match(routes, /req\.query\.status/);
  assert.match(routes, /req\.query\.search/);
  assert.match(routes, /like\(usersTable\.name/);
  assert.match(taskPage, /customers\?search=/);
  assert.match(taskPage, /All statuses/);
  assert.match(taskPage, /tasks\/\$\{id\}\/history/);
  assert.match(taskPage, /entry\.actorName/);
});

test('administrator data and task APIs require the admin session middleware', async () => {
  const routes = await read('artifacts/api-server/src/routes/appliance-circle.ts');
  for (const signature of [
    'router.get("/dashboard-summary", requireAdmin,',
    'router.get("/bookings", requireAdmin,',
    'router.patch("/bookings/:id/status", requireAdmin,',
    'router.patch("/bookings/:id/assign", requireAdmin,',
    'router.get("/technicians", requireAdmin,',
  ]) assert.ok(routes.includes(signature), `Missing protected route: ${signature}`);
});

test('customers can only create and track bookings tied to their own session', async () => {
  const routes = await read('artifacts/api-server/src/routes/appliance-circle.ts');
  const schema = await read('lib/db/src/schema/bookings.ts');
  const app = await read('artifacts/appliance-circle/src/App.tsx');
  const taskPage = await read('artifacts/appliance-circle/src/pages/tasks.tsx');
  assert.match(schema, /customerId: varchar\("customer_id"/);
  assert.match(routes, /router\.post\("\/bookings", requireUser/);
  assert.match(routes, /customerId: user\.id/);
  assert.match(routes, /router\.get\("\/my\/bookings", requireUser/);
  assert.match(routes, /where\(eq\(bookingsTable\.customerId, user\.id\)\)/);
  assert.match(taskPage, /api\('\/my\/bookings'\)/);
  assert.match(taskPage, /Waiting for technician assignment/);
  assert.match(app, /RequireRole roles=\{\['admin'\]\}><Bookings/);
  assert.match(app, /RequireRole roles=\{\['customer'\]\}><Home/);
});

test('booking assignment is restricted to the technician directory and administrator session', async () => {
  const routes = await read('artifacts/api-server/src/routes/appliance-circle.ts');
  const bookingPage = await read('artifacts/appliance-circle/src/pages/bookings.tsx');
  assert.match(routes, /router\.patch\("\/bookings\/:id\/assign", requireAdmin/);
  assert.match(routes, /where\(eq\(techniciansTable\.name, technicianName\)\)/);
  assert.match(bookingPage, /select-technician-/);
  assert.match(bookingPage, /api\/technicians/);
  assert.doesNotMatch(bookingPage, /window\.prompt/);
});

test('customer session API calls include cookies and insurance is an information-only WhatsApp enquiry', async () => {
  const fetcher = await read('lib/api-client-react/src/custom-fetch.ts');
  const bookingPage = await read('artifacts/appliance-circle/src/pages/home.tsx');
  const authPage = await read('artifacts/appliance-circle/src/pages/auth.tsx');
  assert.match(fetcher, /credentials:\s*"include"/);
  assert.match(bookingPage, /wa\.me\/919353096739/);
  assert.match(bookingPage, /Coverage and eligibility are confirmed by the insurer/);
  assert.match(authPage, /navigate\(data\.role === 'admin' \? '\/bookings' : '\/dashboard'\)/);
});

test('signup handles empty API errors and sign-in explains the website features', async () => {
  const authPage = await read('artifacts/appliance-circle/src/pages/auth.tsx');
  const apiApp = await read('artifacts/api-server/src/app.ts');
  const viteConfig = await read('artifacts/appliance-circle/vite.config.ts');
  assert.match(authPage, /response\.text\(\)/);
  assert.match(authPage, /service API\. Make sure the API server is running/);
  assert.match(apiApp, /Unhandled API request error/);
  assert.match(apiApp, /res\.status\(500\)\.json/);
  assert.match(authPage, /What you can do with Appliance Circle/);
  assert.match(authPage, /Track progress/);
  assert.match(authPage, /Ask about appliance insurance on WhatsApp/);
  assert.match(authPage, /Check VITE_API_BASE_URL/);
  assert.match(authPage, /href="#about-title"/);
  assert.match(viteConfig, /proxy:/);
  assert.match(viteConfig, /target: process\.env\.API_PROXY_TARGET \?\? 'http:\/\/localhost:8080'/);
});

test('admin credentials are configured through ignored environment files', async () => {
  const example = await read('.env.local.example');
  const ignore = await read('.gitignore');
  const auth = await read('artifacts/api-server/src/routes/auth.ts');
  assert.match(example, /^ADMIN_EMAIL=abhishekgb644@gmail\.com$/m);
  assert.match(example, /^ADMIN_PASSWORD=$/m);
  assert.match(ignore, /^\.env$/m);
  assert.match(auth, /process\.env\.ADMIN_PASSWORD_HASH/);
  assert.match(auth, /process\.env\.ADMIN_PASSWORD/);
});

test('API development command uses a shell-portable startup script', async () => {
  const apiPackage = JSON.parse(await read('artifacts/api-server/package.json'));
  assert.equal(apiPackage.scripts.dev, 'pnpm run build && pnpm run start');
});

test('Razorpay checkout uses authenticated order and verification APIs with failure handling', async () => {
  const routes = await read('artifacts/api-server/src/routes/appliance-circle.ts');
  const plans = await read('artifacts/appliance-circle/src/pages/plans.tsx');
  assert.match(routes, /router\.post\("\/payments\/razorpay\/order", requireUser/);
  assert.match(routes, /router\.post\("\/payments\/razorpay\/verify", requireUser/);
  assert.match(routes, /Number\.isSafeInteger\(amount\) \|\| amount < 100/);
  assert.match(routes, /createHmac\("sha256", keySecret\)\.update\(`\$\{orderId\}\|\$\{paymentId\}`\)/);
  assert.match(plans, /checkout\.on\('payment\.failed'/);
  assert.equal((plans.match(/credentials: 'include'/g) ?? []).length, 2);
  assert.doesNotMatch(plans, /RAZORPAY_KEY_SECRET/);
});
