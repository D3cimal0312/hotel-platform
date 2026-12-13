import { config } from './config.js';
import { createApp } from './app.js';
import { pool } from './db.js';
import { log } from './logger.js';

const server = createApp().listen(config.port, () => {
  console.log(`API listening on port ${config.port} (${config.env})`);
});

// Render sends SIGTERM on every deploy: finish the requests in flight, then close the database pool.
function shutdown(signal) {
  log('shutdown', { signal });
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));