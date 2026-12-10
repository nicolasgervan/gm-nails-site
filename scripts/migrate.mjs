import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL");
  process.exit(1);
}
const isLocal = /localhost|127\.0\.0\.1/.test(url);
const sql = postgres(url, { ssl: isLocal ? false : "require", max: 1 });

await sql`CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
const dir = join(process.cwd(), "db", "migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
for (const file of files) {
  const applied = await sql`SELECT 1 FROM _migrations WHERE name = ${file}`;
  if (applied.length) {
    console.log(`ya aplicada: ${file}`);
    continue;
  }
  await sql.unsafe(readFileSync(join(dir, file), "utf8"));
  await sql`INSERT INTO _migrations (name) VALUES (${file})`;
  console.log(`aplicada: ${file}`);
}
await sql.end();
console.log("Migraciones OK");
