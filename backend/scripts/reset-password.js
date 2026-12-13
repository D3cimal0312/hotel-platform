import { pool } from '../src/db.js';
import { hashPassword } from '../src/auth/passwords.js';
import { revokeAllRefreshTokens } from '../src/auth/tokens.js';

const email = process.argv[2]?.trim().toLowerCase();
const password = process.env.NEW_PASSWORD;

if (!email) {
  console.error('Usage: NEW_PASSWORD=... pnpm reset-password <email>');
  process.exit(1);
}
if (!password || password.length < 8) {
  console.error('Set NEW_PASSWORD (at least 8 characters).');
  process.exit(1);
}

try {
  const { rows } = await pool.query(
    'UPDATE users SET password_hash = $1 WHERE email = $2 RETURNING id, email, role',
    [await hashPassword(password), email]
  );
  if (rows.length === 0) {
    console.error(`No account with the email "${email}".`);
    process.exitCode = 1;
  } else {
    await revokeAllRefreshTokens(rows[0].id); // end any old sessions
    console.table(rows);
  }
} finally {
  await pool.end();
}