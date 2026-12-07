import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { pool, query } from '../src/db.js';
import { hashPassword } from '../src/auth/passwords.js';

const api = request(createApp());
const PASSWORD = 'correct-horse-battery';
const newEmail = () => `crudtest-${Math.random().toString(36).slice(2, 10)}@example.test`;
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

const post = (path, token, body) => api.post(path).set(bearer(token)).send(body);
const patch = (path, token, body) => api.patch(path).set(bearer(token)).send(body);
const del = (path, token) => api.delete(path).set(bearer(token));
const book = (token, body) => post('/api/bookings', token, body);

async function makeUser(role, propertyId = null) {
  const email = newEmail();
  const { rows } = await query(
    'INSERT INTO users (email, password_hash, role, property_id) VALUES ($1, $2, $3, $4) RETURNING id',
    [email, await hashPassword(PASSWORD), role, propertyId]
  );
  const res = await api.post('/api/auth/login').send({ email, password: PASSWORD });
  return { id: rows[0].id, token: res.body.accessToken };
}

let admin, empA, guest, guest2, propA, propB, roomA1, roomA2, roomB1;

before(async () => {
  admin = await makeUser('admin');
  guest = await makeUser('user');
  guest2 = await makeUser('user');

  propA = (await post('/api/properties', admin.token, { name: 'CRUDTEST Hotel A' })).body.id;
  propB = (await post('/api/properties', admin.token, { name: 'CRUDTEST Hotel B' })).body.id;
  empA = await makeUser('employee', propA);

  const room = async (propertyId, roomNumber, type, rateInr, capacity) => {
    const res = await post('/api/rooms', admin.token, { propertyId, roomNumber, type, rateInr, capacity });
    assert.equal(res.status, 201);
    return res.body.id;
  };
  roomA1 = await room(propA, 'T1', 'Deluxe', 9500, 2);
  roomA2 = await room(propA, 'T2', 'Suite', 16000, 4);
  roomB1 = await room(propB, 'T1', 'Standard', 5000, 2);
});

after(async () => {
  const testHotels = "SELECT id FROM properties WHERE name LIKE 'CRUDTEST %'";
  await query(`DELETE FROM bookings WHERE room_id IN (SELECT id FROM rooms WHERE property_id IN (${testHotels}))`);
  await query("DELETE FROM users WHERE email LIKE 'crudtest-%@example.test'");
  await query(`DELETE FROM rooms WHERE property_id IN (${testHotels})`);
  await query("DELETE FROM properties WHERE name LIKE 'CRUDTEST %'");
  await pool.end();
});

// ---------------------------------------------------------------- properties
test('properties: anyone can list and read hotels', async () => {
  const list = await api.get('/api/properties');
  assert.equal(list.status, 200);
  assert.ok(list.body.data.length >= 14);
  const one = await api.get(`/api/properties/${propA}`);
  assert.equal(one.status, 200);
  assert.equal(one.body.name, 'CRUDTEST Hotel A');
  assert.equal((await api.get('/api/properties/999999999')).status, 404);
  assert.equal((await api.get('/api/properties/abc')).status, 400);
});

test('properties: only admins can write', async () => {
  const body = { name: 'CRUDTEST Nope' };
  assert.equal((await api.post('/api/properties').send(body)).status, 401);
  assert.equal((await post('/api/properties', guest.token, body)).status, 403);
  assert.equal((await post('/api/properties', empA.token, body)).status, 403);
  assert.equal((await patch(`/api/properties/${propA}`, empA.token, { city: 'Pune' })).status, 403);
  assert.equal((await del(`/api/properties/${propA}`, empA.token)).status, 403);
});

test('properties: validation, update, and delete rules', async () => {
  assert.equal((await post('/api/properties', admin.token, { name: 'x' })).status, 400);

  const created = await post('/api/properties', admin.token, { name: 'CRUDTEST Hotel C' });
  assert.equal(created.status, 201);
  assert.equal(created.body.city, 'Mumbai');

  const updated = await patch(`/api/properties/${created.body.id}`, admin.token, { city: 'Navi Mumbai' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.city, 'Navi Mumbai');

  assert.equal((await patch(`/api/properties/${created.body.id}`, admin.token, {})).status, 400);
  assert.equal((await patch(`/api/properties/${created.body.id}`, admin.token, { id: 5 })).status, 400);
  assert.equal((await patch('/api/properties/999999999', admin.token, { city: 'X1' })).status, 404);

  assert.equal((await del(`/api/properties/${propA}`, admin.token)).status, 409); // still has rooms
  assert.equal((await del(`/api/properties/${created.body.id}`, admin.token)).status, 204);
  assert.equal((await api.get(`/api/properties/${created.body.id}`)).status, 404);
});

// ---------------------------------------------------------------- rooms
test('rooms: only admins can create, with validation and duplicate protection', async () => {
  const body = { propertyId: propA, roomNumber: 'T3', type: 'Standard', rateInr: 5000 };
  assert.equal((await api.post('/api/rooms').send(body)).status, 401);
  assert.equal((await post('/api/rooms', empA.token, body)).status, 403);

  assert.equal((await post('/api/rooms', admin.token, { ...body, type: 'Penthouse' })).status, 400);
  assert.equal((await post('/api/rooms', admin.token, { ...body, rateInr: -5 })).status, 400);
  assert.equal((await post('/api/rooms', admin.token, { ...body, capacity: 50 })).status, 400);
  assert.equal((await post('/api/rooms', admin.token, { ...body, propertyId: 999999999 })).status, 400);
  assert.equal((await post('/api/rooms', admin.token, { ...body, roomNumber: 'T1' })).status, 409);

  const ok = await post('/api/rooms', admin.token, body);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.capacity, 2);
  assert.equal(ok.body.rateInr, 5000);
  assert.equal(ok.body.propertyName, 'CRUDTEST Hotel A');

  // Remove it again so later tests still see exactly two rooms at this hotel.
  assert.equal((await del(`/api/rooms/${ok.body.id}`, admin.token)).status, 204);
});

test('rooms: an employee can update their own hotel only', async () => {
  const own = await patch(`/api/rooms/${roomA1}`, empA.token, { rateInr: 9900 });
  assert.equal(own.status, 200);
  assert.equal(own.body.rateInr, 9900);
  await patch(`/api/rooms/${roomA1}`, empA.token, { rateInr: 9500 }); // restore for later tests

  assert.equal((await patch(`/api/rooms/${roomB1}`, empA.token, { rateInr: 1 })).status, 404);
  assert.equal((await patch(`/api/rooms/${roomA1}`, empA.token, { propertyId: propB })).status, 400);
  assert.equal((await patch(`/api/rooms/${roomA1}`, empA.token, {})).status, 400);
  assert.equal((await patch(`/api/rooms/${roomA1}`, guest.token, { rateInr: 1000 })).status, 403);
  assert.equal((await api.patch(`/api/rooms/${roomA1}`).send({ rateInr: 1000 })).status, 401);
  assert.equal((await patch(`/api/rooms/${roomB1}`, admin.token, { capacity: 3 })).status, 200);
});

test('rooms: search filters and pagination', async () => {
  const get = (qs) => api.get(`/api/rooms?propertyId=${propA}&${qs}`);

  const suites = await get('type=Suite');
  assert.equal(suites.body.data.length, 1);
  assert.equal(suites.body.data[0].roomNumber, 'T2');

  const pricey = await get('minRate=10000');
  assert.deepEqual(pricey.body.data.map((r) => r.roomNumber), ['T2']);

  const cheap = await get('maxRate=10000&type=Deluxe');
  assert.deepEqual(cheap.body.data.map((r) => r.roomNumber), ['T1']);

  const family = await get('minCapacity=3');
  assert.deepEqual(family.body.data.map((r) => r.roomNumber), ['T2']);

  const page2 = await get('pageSize=1&page=2');
  assert.equal(page2.body.data.length, 1);
  assert.equal(page2.body.total, 2);
  assert.equal(page2.body.data[0].roomNumber, 'T2');
});

test('rooms: search rejects bad filters', async () => {
  assert.equal((await api.get('/api/rooms?type=Penthouse')).status, 400);
  assert.equal((await api.get('/api/rooms?checkIn=2031-03-10')).status, 400);
  assert.equal((await api.get('/api/rooms?checkIn=2031-03-12&checkOut=2031-03-10')).status, 400);
  assert.equal((await api.get('/api/rooms?checkIn=2031-02-30&checkOut=2031-03-10')).status, 400);
  assert.equal((await api.get('/api/rooms?pageSize=500')).status, 400);
});

test('rooms: availability search hides booked rooms and respects back-to-back stays', async () => {
  const stay = await book(guest.token, { roomId: roomA1, checkIn: '2031-03-10', checkOut: '2031-03-12' });
  assert.equal(stay.status, 201);

  const search = async (checkIn, checkOut) =>
    (await api.get(`/api/rooms?propertyId=${propA}&checkIn=${checkIn}&checkOut=${checkOut}`)).body.data.map((r) => r.roomNumber);

  assert.deepEqual(await search('2031-03-11', '2031-03-13'), ['T2']);        // overlaps: T1 hidden
  assert.deepEqual(await search('2031-03-12', '2031-03-14'), ['T1', 'T2']);  // arrives as the guest leaves
  assert.deepEqual(await search('2031-03-08', '2031-03-10'), ['T1', 'T2']);  // leaves as the guest arrives

  const cancel = await patch(`/api/bookings/${stay.body.id}`, guest.token, { status: 'cancelled' });
  assert.equal(cancel.status, 200);
  assert.deepEqual(await search('2031-03-11', '2031-03-13'), ['T1', 'T2']);  // cancelled stays do not block
});

test('rooms: detail and delete rules', async () => {
  assert.equal((await api.get(`/api/rooms/${roomA1}`)).status, 200);
  assert.equal((await api.get('/api/rooms/999999999')).status, 404);

  assert.equal((await del(`/api/rooms/${roomA1}`, empA.token)).status, 403);
  assert.equal((await del(`/api/rooms/${roomA1}`, admin.token)).status, 409); // has bookings

  const spare = await post('/api/rooms', admin.token, { propertyId: propA, roomNumber: 'T9', type: 'Standard', rateInr: 4000 });
  assert.equal((await del(`/api/rooms/${spare.body.id}`, admin.token)).status, 204);
  assert.equal((await api.get(`/api/rooms/${spare.body.id}`)).status, 404);
});

// ---------------------------------------------------------------- bookings: create
test('bookings: price is calculated by the server, and overlaps are refused', async () => {
  const res = await book(guest.token, { roomId: roomA2, checkIn: '2031-04-01', checkOut: '2031-04-04', amountInr: 1 });
  assert.equal(res.status, 201);
  assert.equal(res.body.amountInr, 48000);          // 3 nights x 16,000; the client's amountInr is ignored
  assert.equal(res.body.status, 'confirmed');
  assert.equal(res.body.userId, guest.id);
  assert.equal(res.body.checkIn, '2031-04-01');

  const clash = await book(guest2.token, { roomId: roomA2, checkIn: '2031-04-03', checkOut: '2031-04-05' });
  assert.equal(clash.status, 409);
  const inside = await book(guest2.token, { roomId: roomA2, checkIn: '2031-04-02', checkOut: '2031-04-03' });
  assert.equal(inside.status, 409);

  const next = await book(guest2.token, { roomId: roomA2, checkIn: '2031-04-04', checkOut: '2031-04-06' });
  assert.equal(next.status, 201);                   // back-to-back is fine
});

test('bookings: simultaneous requests for the same room cannot both succeed', async () => {
  const body = { roomId: roomA2, checkIn: '2031-09-01', checkOut: '2031-09-03' };
  const results = await Promise.all([book(guest.token, body), book(guest2.token, body)]);
  const statuses = results.map((r) => r.status).sort();
  assert.deepEqual(statuses, [201, 409]);
});

test('bookings: invalid requests are rejected', async () => {
  const ok = { roomId: roomA1, checkIn: '2031-06-01', checkOut: '2031-06-03' };
  assert.equal((await api.post('/api/bookings').send(ok)).status, 401);
  assert.equal((await book(guest.token, { ...ok, checkIn: '2020-01-01', checkOut: '2020-01-02' })).status, 400); // past
  assert.equal((await book(guest.token, { ...ok, checkOut: '2031-06-01' })).status, 400);                         // zero nights
  assert.equal((await book(guest.token, { ...ok, checkOut: '2031-05-30' })).status, 400);                         // reversed
  assert.equal((await book(guest.token, { ...ok, checkOut: '2031-07-05' })).status, 400);                         // over 30 nights
  assert.equal((await book(guest.token, { ...ok, checkIn: '2031-02-30' })).status, 400);                          // not a real date
  assert.equal((await book(guest.token, { ...ok, checkIn: '01/06/2031' })).status, 400);                          // wrong format
  assert.equal((await book(guest.token, { ...ok, roomId: 'abc' })).status, 400);
  assert.equal((await book(guest.token, { ...ok, roomId: 999999999 })).status, 404);
});

test('bookings: staff create walk-ins for their own hotel only', async () => {
  const walkIn = { roomId: roomA1, checkIn: '2031-05-01', checkOut: '2031-05-03', guestName: 'Walk In Guest' };
  const ok = await book(empA.token, walkIn);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.userId, null);
  assert.equal(ok.body.guestName, 'Walk In Guest');
  assert.equal(ok.body.amountInr, 19000);

  assert.equal((await book(empA.token, { ...walkIn, checkIn: '2031-05-10', checkOut: '2031-05-11', guestName: undefined })).status, 400);
  assert.equal((await book(empA.token, { ...walkIn, roomId: roomB1 })).status, 404);               // other hotel
  assert.equal((await book(admin.token, { ...walkIn, roomId: roomB1 })).status, 201);              // admins may book anywhere
});

test('bookings: a guest cannot supply a different guest name', async () => {
  const res = await book(guest.token, { roomId: roomA1, checkIn: '2031-10-01', checkOut: '2031-10-02', guestName: 'Someone Else' });
  assert.equal(res.status, 201);
  assert.equal(res.body.guestName, null);
  assert.equal(res.body.userId, guest.id);
});

// ---------------------------------------------------------------- bookings: status changes
test('bookings: guests can cancel their own booking and the dates become free again', async () => {
  const dates = { roomId: roomA1, checkIn: '2031-08-01', checkOut: '2031-08-03' };
  const made = await book(guest.token, dates);
  const url = `/api/bookings/${made.body.id}`;

  assert.equal((await patch(url, guest2.token, { status: 'cancelled' })).status, 404);   // not theirs
  assert.equal((await patch(url, guest.token, { status: 'checked_in' })).status, 403);   // front desk only
  assert.equal((await patch(url, guest.token, { status: 'bogus' })).status, 400);
  assert.equal((await patch(url, guest.token, { status: 'cancelled' })).status, 200);
  assert.equal((await patch(url, guest.token, { status: 'cancelled' })).status, 409);    // already cancelled

  assert.equal((await book(guest2.token, dates)).status, 201);                           // slot is free again
});

test('bookings: staff move a stay through check-in and check-out in order', async () => {
  const made = await book(empA.token, { roomId: roomA1, checkIn: '2031-11-01', checkOut: '2031-11-03', guestName: 'Front Desk Guest' });
  const url = `/api/bookings/${made.body.id}`;

  assert.equal((await patch(url, empA.token, { status: 'checked_out' })).status, 409);   // cannot skip check-in
  const inn = await patch(url, empA.token, { status: 'checked_in' });
  assert.equal(inn.status, 200);
  assert.equal(inn.body.status, 'checked_in');
  assert.equal((await patch(url, empA.token, { status: 'cancelled' })).status, 409);     // too late to cancel
  assert.equal((await patch(url, empA.token, { status: 'checked_out' })).status, 200);
  assert.equal((await patch(url, empA.token, { status: 'checked_in' })).status, 409);    // finished stays are final
  assert.equal((await patch(url, guest.token, { status: 'cancelled' })).status, 404);    // not the guest's booking
});

test('bookings: an employee cannot change another hotel\'s booking', async () => {
  const other = await book(admin.token, { roomId: roomB1, checkIn: '2031-12-01', checkOut: '2031-12-02', guestName: 'Hotel B Guest' });
  assert.equal(other.status, 201);
  assert.equal((await patch(`/api/bookings/${other.body.id}`, empA.token, { status: 'checked_in' })).status, 404);
  assert.equal((await patch(`/api/bookings/${other.body.id}`, admin.token, { status: 'checked_in' })).status, 200);
});