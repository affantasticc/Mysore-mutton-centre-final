import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env['SQL_HOST'] &&
      process.env['SQL_USER'] &&
      process.env['SQL_DB_NAME'],
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    const sqlHost = process.env['SQL_HOST'];
    const parsedPort = process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined;
    const isRemoteTcpHost = Boolean(
      sqlHost &&
        !sqlHost.startsWith('/') &&
        sqlHost !== 'localhost' &&
        sqlHost !== '127.0.0.1',
    );
    const ssl =
      process.env['SQL_SSL'] === 'true'
        ? { rejectUnauthorized: false }
        : process.env['SQL_SSL'] === 'false'
          ? false
          : isRemoteTcpHost
            ? { rejectUnauthorized: false }
            : undefined;

    global._postgresPool = new Pool({
      host: sqlHost,
      port: Number.isFinite(parsedPort) ? parsedPort : undefined,
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      ssl,
      max: process.env['VERCEL'] ? 3 : 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
