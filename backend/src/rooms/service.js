import { query } from '../db.js';
import { AppError } from '../errors.js';
import { log } from '../logger.js';
import { buildUpdate } from '../sql.js';

const BASE = 'FROM rooms r JOIN properties p ON p.id = r.property_id';
const COLUMNS = `r.id, r.property_id AS "propertyId", p.name AS "propertyName",
  r.room_number AS "roomNumber", r.type, r.rate_inr AS "rateInr", r.capacity, r.image_url AS "imageUrl"`;
const UPDATABLE = { roomNumber: 'room_number', type: 'type', rateInr: 'rate_inr', capacity: 'capacity' };

const format = (row) => ({ ...row, rateInr: Number(row.rateInr) });

export async function searchRooms({ propertyId, type, minRate, maxRate, minCapacity, checkIn, checkOut, page, pageSize }) {
  const params = [];
  const where = [];
  const add = (condition, value) => {
    params.push(value);
    where.push(condition.replace('?', `$${params.length}`));
  };

  if (propertyId) add('r.property_id = ?', propertyId);
  if (type) add('r.type = ?', type);
  if (minRate !== undefined) add('r.rate_inr >= ?', minRate);
  if (maxRate !== undefined) add('r.rate_inr <= ?', maxRate);
  if (minCapacity) add('r.capacity >= ?', minCapacity);

  // Available = no active booking overlaps the wanted dates. Two stays overlap when each
  // starts before the other ends, so checking out on the day someone else arrives is fine.
  if (checkIn && checkOut) {
    params.push(checkIn, checkOut);
    where.push(
      `NOT EXISTS (SELECT 1 FROM bookings b WHERE b.room_id = r.id AND b.status <> 'cancelled'
         AND b.check_in < $${params.length} AND b.check_out > $${params.length - 1})`
    );
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await query(`SELECT count(*) ${BASE} ${clause}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT ${COLUMNS} ${BASE} ${clause} ORDER BY r.property_id, r.room_number
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, (page - 1) * pageSize]
  );
  return { data: rows.map(format), page, pageSize, total };
}

export async function getRoom(id) {
  const { rows } = await query(`SELECT ${COLUMNS} ${BASE} WHERE r.id = $1`, [id]);
  if (!rows[0]) throw new AppError(404, 'Room not found');
  return format(rows[0]);
}

function mapDbError(err) {
  if (err.code === '23505') return new AppError(409, 'That room number already exists at this hotel');
  if (err.code === '23503') return new AppError(400, 'That hotel does not exist');
  return err;
}

export async function createRoom({ propertyId, roomNumber, type, rateInr, capacity }, actorId) {
  try {
    const { rows } = await query(
      `INSERT INTO rooms (property_id, room_number, type, rate_inr, capacity)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [propertyId, roomNumber, type, rateInr, capacity]
    );
    log('room_created', { actorId, roomId: rows[0].id, propertyId });
    return getRoom(rows[0].id);
  } catch (err) {
    throw mapDbError(err);
  }
}

// scope comes from the scopeToProperty middleware: {} for admins, { propertyId } for employees.
// An employee updating a room at another hotel matches no row, so they get 404.
export async function updateRoom(id, changes, scope, actorId) {
  const { sets, params } = buildUpdate(changes, UPDATABLE);
  params.push(id);
  let where = `id = $${params.length}`;
  if (scope.propertyId) {
    params.push(scope.propertyId);
    where += ` AND property_id = $${params.length}`;
  }
  try {
    const { rows } = await query(`UPDATE rooms SET ${sets} WHERE ${where} RETURNING id`, params);
    if (!rows[0]) throw new AppError(404, 'Room not found');
  } catch (err) {
    throw mapDbError(err);
  }
  log('room_updated', { actorId, roomId: id, fields: Object.keys(changes) });
  return getRoom(id);
}

export async function deleteRoom(id, actorId) {
  try {
    const result = await query('DELETE FROM rooms WHERE id = $1', [id]);
    if (result.rowCount === 0) throw new AppError(404, 'Room not found');
  } catch (err) {
    if (err.code === '23001' || err.code === '23503') {
      throw new AppError(409, 'This room has bookings and cannot be deleted');
    }
    throw err;
  }
  log('room_deleted', { actorId, roomId: id });
}