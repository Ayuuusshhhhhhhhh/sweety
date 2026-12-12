import pg from 'pg';

/**
 * Runs once before the suite: creates the test database if it is missing and
 * applies migrations to it. Never touches DATABASE_URL (development data).
 */
export async function setup() {
  process.env.NODE_ENV = 'test';
  const { config } = await import('../src/config.js');

  const url = new URL(config.databaseUrl);
  const dbName = url.pathname.slice(1);
  const adminUrl = new URL(config.databaseUrl);
  adminUrl.pathname = '/postgres';

  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  try {
    await admin.connect();
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (exists.rowCount === 0) {
      // Identifiers cannot be parameterized; the name was validated to match /_test$/ in config.
      await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
    }
  } catch (err) {
    throw new Error(
      `Cannot reach PostgreSQL for tests at ${url.host}. Start it with "npm run db:up". (${(err as Error).message})`,
    );
  } finally {
    await admin.end().catch(() => {});
  }

  const { migrate } = await import('../src/db/migrate.js');
  const { pool } = await import('../src/db/pool.js');
  await migrate(false);
  await pool.end();
}
