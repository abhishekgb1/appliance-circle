import { randomBytes, scryptSync } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import 'dotenv/config';
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must be set.');
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL?.trim().toLowerCase() === 'true'
    ? { rejectUnauthorized: true }
    : false,
});

function parseCsv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted && c === '"' && text[i + 1] === '"') { field += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) { row.push(field); field = ''; }
    else if ((c === '\n' || c === '\r') && !quoted) { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); if (row.some(v => v.trim())) rows.push(row); row = []; field = ''; }
    else field += c;
  }
  row.push(field); if (row.some(v => v.trim())) rows.push(row);
  const headers = rows.shift().map(h => h.trim().toLowerCase());
  return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, (values[i] ?? '').trim()])));
}

const input = process.argv[2];
if (!input) { console.error('Usage: node scripts/import-customers.mjs <customers.csv>'); process.exit(2); }
const records = parseCsv(await readFile(resolve(input), 'utf8'));
if (!records.length) throw new Error('CSV has no customer rows.');
if (!['name', 'email'].every(key => Object.hasOwn(records[0], key))) throw new Error('CSV must include name,email columns. Optional columns: phone,address.');
const emails = new Set();
for (const [i, c] of records.entries()) {
  c.name = c.name?.trim(); c.email = c.email?.trim().toLowerCase();
  if (!c.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) throw new Error(`Invalid name or email on CSV row ${i + 2}.`);
  if (emails.has(c.email)) throw new Error(`Duplicate email in CSV: ${c.email}`); emails.add(c.email);
}
const credentials = [];
try {
  for (const c of records) {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [c.email]);
    if (existing.rowCount) {
      await pool.query('UPDATE users SET name = $1, phone = $2, address = $3, role = \'customer\', active = true WHERE email = $4', [c.name, c.phone || null, c.address || null, c.email]);
      continue;
    }
    const password = randomBytes(18).toString('base64url');
    const salt = randomBytes(16); const hash = scryptSync(password, salt, 64);
    const passwordHash = `${salt.toString('hex')}:${hash.toString('hex')}`;
    const id = randomBytes(16).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
    await pool.query('INSERT INTO users (id,email,password_hash,name,phone,address,role,active) VALUES ($1,$2,$3,$4,$5,$6,\'customer\',true)', [id, c.email, passwordHash, c.name, c.phone || null, c.address || null]);
    credentials.push({ name: c.name, email: c.email, temporary_password: password });
  }
} finally { await pool.end(); }
if (credentials.length) {
  const out = resolve('imported-customer-credentials.csv');
  await writeFile(out, ['name,email,temporary_password', ...credentials.map(c => [c.name,c.email,c.temporary_password].map(v => `"${String(v).replaceAll('"','""')}"`).join(','))].join('\n'), { flag: 'wx' });
  console.log(`Imported ${records.length} customer records. One-time credentials for ${credentials.length} new accounts saved to ${out}; distribute securely and delete the file after delivery.`);
} else console.log(`Updated ${records.length} existing customer records. Existing credentials were preserved.`);
