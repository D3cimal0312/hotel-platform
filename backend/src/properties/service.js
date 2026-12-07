import { query } from '../db.js';
import { AppError } from '../errors.js';
import { log } from '../logger.js';
import { buildUpdate } from '../sql.js';

const COLUMNS = 'id, name, city, address, description, created_at AS "createdAt"';
const UPDATABLE = { name: 'name', city: 'city', address: 'address', description: 'description' };

export async function listProperties() {
  const { rows } = await query(`SELECT ${COLUMNS} FROM properties ORDER BY name`);
  return { data: rows, total: rows.length };
}

export async function getProperty(id) {
  const { rows } = await query(`SELECT ${COLUMNS} FROM properties WHERE id = $1`, [id]);
  if (!rows[0]) throw new AppError(404, 'Hotel not found');
  return rows[0];
}

export async function createProperty({ name, city, address, description }, actorId) {
  const { rows } = await query(
    `INSERT INTO properties (name, city, address, description) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [name, city, address, description]
  );
  log('property_created', { actorId, propertyId: rows[0].id });
  return rows[0];
}

export async function updateProperty(id, changes, actorId) {
  const { sets, params } = buildUpdate(changes, UPDATABLE);
  const { rows } = await query(
    `UPDATE properties SET ${sets} WHERE id = $${params.length + 1} RETURNING ${COLUMNS}`,
    [...params, id]
  );
  if (!rows[0]) throw new AppError(404, 'Hotel not found');
  log('property_updated', { actorId, propertyId: id });
  return rows[0];
}

export async function deleteProperty(id, actorId) {
  try {
    const result = await query('DELETE FROM properties WHERE id = $1', [id]);
    if (result.rowCount === 0) throw new AppError(404, 'Hotel not found');
  } catch (err) {
    // Rooms and staff accounts reference the hotel (ON DELETE RESTRICT).
    // PostgreSQL reports RESTRICT as 23001 and plain foreign-key violations as 23503.
    if (err.code === '23001' || err.code === '23503') {
      throw new AppError(409, 'This hotel still has rooms or staff. Remove or move them first.');
    }
    throw err;
  }
  log('property_deleted', { actorId, propertyId: id });
}