import { query } from '../db.js';
import { AppError } from '../errors.js';
import { log } from '../logger.js';
import { nightsBetween } from '../cleaning/index.js';

const MAX_NIGHTS = 30;

const BASE = `FROM bookings b
  JOIN rooms r ON r.id = b.room_id
  JOIN properties p ON p.id = r.property_id`;

// to_char keeps dates as plain "YYYY-MM-DD" text, so time zones cannot shift a date by a day.
const COLUMNS = `b.id, b.room_id AS "roomId", r.room_number AS "roomNumber", r.type AS "roomType",
  r.property_id AS "propertyId", p.name AS "propertyName",
  b.user_id AS "userId", b.guest_name AS "guestName",
  to_char(b.check_in, 'YYYY-MM-DD') AS "checkIn", to_char(b.check_out, 'YYYY-MM-DD') AS "checkOut",
  b.amount_inr AS "amountInr", b.status`;

const format = (row) => ({ ...row, amountInr: Number(row.amountInr) });
const round2 = (x) => Math.round(x * 100) / 100;
const isStaff = (user) => user.role === 'admin' || user.role === 'employee';

// Hotel guests arrive in India, so "today" means today in India.
const todayInIndia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

// The heart of access control for bookings: which rows may this person see?
// It fails closed: any role that is not admin or employee is treated as a guest.
function scopeCondition(user, params) {
  if (user.role === 'admin') return null;
  if (user.role === 'employee') {
    if (!user.propertyId) throw new AppError(403, 'You do not have permission to do this');
    params.push(user.propertyId);
    return `r.property_id = $${params.length}`;
  }
  params.push(user.id);
  return `b.user_id = $${params.length}`;
}

export async function listBookings(user, { status, propertyId, page, pageSize }) {
  const params = [];
  const where = [];

  const scope = scopeCondition(user, params);
  if (scope) where.push(scope);
  if (status) { params.push(status); where.push(`b.status = $${params.length}`); }
  // Only admins may choose a hotel. For employees the token decides and this is ignored.
  if (propertyId && user.role === 'admin') { params.push(propertyId); where.push(`r.property_id = $${params.length}`); }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await query(`SELECT count(*) ${BASE} ${clause}`, params)).rows[0].count);
  const { rows } = await query(
    `SELECT ${COLUMNS} ${BASE} ${clause} ORDER BY b.check_in DESC, b.id DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, (page - 1) * pageSize]
  );
  return { data: rows.map(format), page, pageSize, total };
}

export async function getBooking(user, id) {
  const params = [id];
  const where = ['b.id = $1'];
  const scope = scopeCondition(user, params);
  if (scope) where.push(scope);

  const { rows } = await query(`SELECT ${COLUMNS} ${BASE} WHERE ${where.join(' AND ')}`, params);
  // 404, not 403: a booking outside your scope looks exactly like one that does not exist.
  if (!rows[0]) throw new AppError(404, 'Booking not found');
  return format(rows[0]);
}

export async function createBooking(user, { roomId, checkIn, checkOut, guestName }) {
  const staff = isStaff(user);
  if (staff && !guestName) throw new AppError(400, 'guestName is required when staff create a booking');

  const room = (await query('SELECT id, property_id, rate_inr FROM rooms WHERE id = $1', [roomId])).rows[0];
  // An employee cannot even learn that a room at another hotel exists.
  if (!room || (user.role === 'employee' && room.property_id !== user.propertyId)) {
    throw new AppError(404, 'Room not found');
  }

  if (checkIn < todayInIndia()) throw new AppError(400, 'Check-in cannot be in the past');
  const nights = nightsBetween(checkIn, checkOut);
  if (nights > MAX_NIGHTS) throw new AppError(400, `A stay can be at most ${MAX_NIGHTS} nights`);

  // The price is always calculated here, from the stored rate.
  const amount = round2(nights * Number(room.rate_inr));

  try {
    const { rows } = await query(
      `INSERT INTO bookings (room_id, user_id, guest_name, check_in, check_out, amount_inr)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [roomId, staff ? null : user.id, staff ? guestName : null, checkIn, checkOut, amount]
    );
    log('booking_created', { bookingId: rows[0].id, byUserId: user.id, byRole: user.role, roomId });
    return getBooking(user, rows[0].id);
  } catch (err) {
    // Two overlapping requests cannot both succeed: the database's exclusion constraint
    // refuses the second one, however close together they arrive.
    if (err.code === '23P01') throw new AppError(409, 'This room is not available for those dates');
    throw err;
  }
}

// Which status changes are allowed. Nothing can leave "checked_out" or "cancelled".
const TRANSITIONS = {
  confirmed: ['checked_in', 'cancelled'],
  checked_in: ['checked_out'],
  checked_out: [],
  cancelled: [],
};

export async function changeStatus(user, id, newStatus) {
  const booking = await getBooking(user, id); // 404 if outside this person's scope

  // Guests may only cancel. Check-in and check-out belong to the front desk.
  if (!isStaff(user) && newStatus !== 'cancelled') {
    throw new AppError(403, 'You do not have permission to do this');
  }
  if (!TRANSITIONS[booking.status].includes(newStatus)) {
    throw new AppError(409, `A ${booking.status} booking cannot be changed to ${newStatus}`);
  }

  // "AND status = current" means if someone else changed it meanwhile, nothing matches.
  const { rows } = await query(
    'UPDATE bookings SET status = $1 WHERE id = $2 AND status = $3 RETURNING id',
    [newStatus, id, booking.status]
  );
  if (!rows[0]) throw new AppError(409, 'This booking was just changed by someone else. Reload and try again.');

  log('booking_status_changed', { bookingId: id, byUserId: user.id, from: booking.status, to: newStatus });
  return getBooking(user, id);
}