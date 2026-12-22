// Vincula los turnos existentes con la agenda de clientas.
// Idempotente: re-ejecutarlo no crea duplicados ni pisa datos.
// Uso: npm run db:backfill-customers
import postgres from "postgres";
import { phoneKey } from "./phone-key.mjs";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL");
  process.exit(1);
}
const sql = postgres(url, { ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require", max: 1, prepare: false });

const appts = await sql`
  SELECT id, customer_name, customer_phone, customer_email
  FROM appointments
  WHERE customer_id IS NULL
  ORDER BY starts_at DESC`;

let created = 0;
let linked = 0;
const byKey = new Map();
for (const a of appts) {
  const key = phoneKey(a.customer_phone ?? "");
  if (!key) continue;
  // el más reciente ya quedó primero por el ORDER BY starts_at DESC
  if (!byKey.has(key)) {
    byKey.set(key, { name: a.customer_name, phone: a.customer_phone, email: a.customer_email ?? null });
  }
}

for (const [key, info] of byKey) {
  const rows = await sql`
    INSERT INTO customers (name, phone, phone_key, email)
    VALUES (${info.name.slice(0, 100)}, ${String(info.phone).slice(0, 25)}, ${key}, ${info.email})
    ON CONFLICT (phone_key) DO UPDATE SET email = COALESCE(customers.email, EXCLUDED.email), updated_at = now()
    RETURNING id, (xmax = 0) AS inserted`;
  if (rows[0]?.inserted) created++;
}

for (const a of appts) {
  const key = phoneKey(a.customer_phone ?? "");
  if (!key) continue;
  const r = await sql`
    UPDATE appointments SET customer_id = (SELECT id FROM customers WHERE phone_key = ${key})
    WHERE id = ${a.id} AND customer_id IS NULL`;
  linked += r.count;
}

console.log(`Clientas creadas: ${created} · turnos vinculados: ${linked}`);
await sql.end();
