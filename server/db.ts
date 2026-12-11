// Optional Postgres. When DATABASE_URL is not set the app keeps working with in-memory storage.
import pg from 'pg';

let pool: pg.Pool | null = null;
let ready: Promise<void> | null = null;

export const dbEnabled = () => !!process.env.DATABASE_URL;

export function getPool(): pg.Pool | null {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    const url = process.env.DATABASE_URL;
    const local = /@(localhost|127\.0\.0\.1)/.test(url);
    pool = new pg.Pool({ connectionString: url, max: 5, ssl: local ? undefined : { rejectUnauthorized: false } });
    pool.on('error', (e) => console.error('database error:', e.message));
  }
  return pool;
}

/** Creates tables once. Safe to call on every request. */
export function ensureSchema(): Promise<void> {
  const p = getPool();
  if (!p) return Promise.resolve();
  ready ??= p.query(`
    CREATE TABLE IF NOT EXISTS kitchen_applications (
      id text PRIMARY KEY, kitchen text NOT NULL, owner text NOT NULL, phone text NOT NULL, area text NOT NULL, campus text NOT NULL,
      meals text[] NOT NULL, veg text NOT NULL, price_per_meal integer NOT NULL, capacity integer NOT NULL, note text NOT NULL,
      created_at bigint NOT NULL
    );
    CREATE INDEX IF NOT EXISTS kitchen_applications_created ON kitchen_applications (created_at DESC);
    CREATE TABLE IF NOT EXISTS apply_hits (ip text NOT NULL, at bigint NOT NULL);
    CREATE INDEX IF NOT EXISTS apply_hits_ip ON apply_hits (ip, at);
  `).then(() => undefined).catch((e) => { ready = null; throw e; });
  return ready;
}
