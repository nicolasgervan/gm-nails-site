import postgres from "postgres";

const url = process.env.DATABASE_URL ?? "postgres://localhost:5432/gm_nails";
const isLocal = /localhost|127\.0\.0\.1/.test(url);

const globalForSql = globalThis as unknown as { sql?: postgres.Sql };
export const sql =
  globalForSql.sql ??
  postgres(url, {
    ssl: isLocal ? false : "require",
    max: 5,
    prepare: false,
  });
if (process.env.NODE_ENV !== "production") globalForSql.sql = sql;
