import { query } from '../db.js';
import { AppError } from '../errors.js';
import { log } from '../logger.js';
import { hashPassword } from '../auth/passwords.js';
import { revokeAllRefreshTokens } from '../auth/tokens.js';

const COLUMNS = 'id, email, role, property_id AS "propertyId", created_at AS "createdAt"';

async function assertHotelExists(propertyId) {
  const { rows } = await query('SELECT id FROM properties WHERE id = $1', [propertyId]);
  if (!rows[0]) throw new AppError(400, 'That hotel does not exist');
}

export async function listUsers({ role, page, pageSize }) {
  const params = [];
  const where = role ? (params.push(role), `WHERE role = $${params.length}`) : '';

  const total = Number((await query(`SELECT count(*) FROM users ${where}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM users ${where} ORDER BY id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, (page - 1) * pageSize]
  );
  return { data: rows, page, pageSize, total };
}

export async function createUser({ email, password, role, propertyId }, actorId) {
  if (role === 'employee') await assertHotelExists(propertyId);

  try {
    const { rows } = await query(
      `INSERT INTO users (email, password_hash, role, property_id)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [email, await hashPassword(password), role, role === 'employee' ? propertyId : null]
    );
    log('user_created', { actorId, userId: rows[0].id, role });
    return rows[0];
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'An account with this email already exists');
    throw err;
  }
}

export async function updateUser(id, changes, actorId) {
  const current = (await query('SELECT id, email, role, property_id FROM users WHERE id = $1', [id])).rows[0];
  if (!current) throw new AppError(404, 'User not found');
  if (id === actorId && changes.role !== undefined && changes.role !== current.role) {
    throw new AppError(409, 'You cannot change your own role');
  }

  const role = changes.role ?? current.role;
  let propertyId = 'propertyId' in changes ? changes.propertyId : current.property_id;

  // The database enforces this pairing too; checking here turns it into a clear 400.
  if (role === 'employee') {
    if (propertyId === null || propertyId === undefined) throw new AppError(400, 'Employees must be assigned to a hotel');
    await assertHotelExists(propertyId);
  } else {
    propertyId = null;
  }

  const fields = { role, property_id: propertyId };
  if (changes.email !== undefined) fields.email = changes.email;
  if (changes.password !== undefined) fields.password_hash = await hashPassword(changes.password);

  const keys = Object.keys(fields);
  const sets = keys.map((key, i) => `${key} = $${i + 1}`).join(', ');
  let row;
  try {
    ({ rows: [row] } = await query(
      `UPDATE users SET ${sets} WHERE id = $${keys.length + 1} RETURNING ${COLUMNS}`,
      [...keys.map((key) => fields[key]), id]
    ));
  } catch (err) {
    if (err.code === '23505') throw new AppError(409, 'An account with this email already exists');
    throw err;
  }

  // A changed role or hotel must not keep working from an old refresh token.
  if (role !== current.role || propertyId !== current.property_id) await revokeAllRefreshTokens(id);
  log('user_updated', { actorId, userId: id, role });
  return row;
}
