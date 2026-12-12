import pg from 'pg';
import { config } from './config.js';

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: config.dbPoolMax,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000, // a sleeping Neon database can take a few seconds to wake up
});

pool.on('error', (err) => console.error('Unexpected database error', err));

export const query = (text, params) => pool.query(text, params);