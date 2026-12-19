import postgres, { type Sql } from "postgres";

/**
 * Single pooled Postgres client, created lazily so builds don't need DATABASE_URL.
 * `prepare: false` is required by Supabase's transaction pooler.
 * Cached on globalThis so dev hot-reloads don't open a new pool on every change.
 */
const globalForDb = globalThis as unknown as { __yirSql?: Sql };

export function getDb(): Sql {
  if (globalForDb.__yirSql) {
    return globalForDb.__yirSql;
  }

  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not configured on the server.");
  }

  const sql = postgres(url, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  globalForDb.__yirSql = sql;
  return sql;
}
