import { neon } from '@neondatabase/serverless';
import { drizzle as drizzleHttp } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePool } from 'drizzle-orm/neon-serverless';
import { Pool } from '@neondatabase/serverless';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL || process.env.DATABASE_URL_POOLED;

if (!connectionString) {
  // Allow build-time analysis without a live DB; runtime calls will fail clearly.
  console.warn('DATABASE_URL is not set. Database operations will fail until configured.');
}

const effectiveConnectionString =
  connectionString || 'postgresql://placeholder:placeholder@localhost:5432/placeholder';

// HTTP driver for simple serverless queries.
export const sql = neon(effectiveConnectionString);
export const db = drizzleHttp(sql, { schema });

// Pooled/WebSocket-capable client for interactive transactions (approvals, etc.).
const pool = new Pool({ connectionString: effectiveConnectionString });
export const txDb = drizzlePool(pool, { schema });

export type DB = typeof db;
export type TxDB = typeof txDb;
