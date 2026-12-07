import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool, query } from '../src/db.js';
import { hashPassword } from '../src/auth/passwords.js';

const api = request(createApp());
const PASSWORD = 'correct-horse-battery';
const newEmail = () => `dashtest-${Math.random().toString(36).slice(2, 10)}@example.test`;
const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const WINDOW = 'from=2032-01-01&to=2032-01-11'; // 10 nights: Jan 1 to Jan 10

async function makeUser(role, propertyId = null) {
  const email = newEmail();
  await query('INSERT INTO users (email, password_hash, role, property_id) VALUES ($1, $2, $3, $4)',
    [email, await hashPassword(PASSWORD), role, propertyId]);
  const res = await api.post('/api/auth/login').send({ email, password: PASSWORD });
  return { token: res.body.accessToken };
}

const stay = (roomId, checkIn, checkOut, amount, status = 'confirmed') =>
  query(
    `INSERT INTO bookings (room_id, guest_name, check_in, check_out, amount_inr, status)
     VALUES ($1, 'DASHTEST Guest', $2, $3, $4, $5)`,
    [roomId, checkIn, checkOut, amount, status]
  );

let admin, empA, guest, hotelA, hotelB;

before(async () => {
  const hotel = async (name) => (await query('INSERT INTO properties (name) VALUES ($1) RETURNING id', [name])).rows[0].id;
  const room = async (propertyId, number, type, rate) =>
    (await query('INSERT INTO rooms (property_id, room_number, type, rate_inr) VALUES ($1, $2, $3, $4) RETURNING id', [propertyId, number, type, rate])).rows[0].id;

  hotelA = await hotel('DASHTEST Hotel A');
  hotelB = await hotel('DASHTEST Hotel B');
  const r1 = await room(hotelA, 'D1', 'Deluxe', 10000);
  const r2 = await room(hotelA, 'D2', 'Suite', 20000);
  const r3 = await room(hotelB, 'D1', 'Standard', 5000);

  await stay(r1, '2032-01-01', '2032-01-05', 40000);                 // 4 nights inside the window
  await stay(r2, '2031-12-30', '2032-01-02', 60000);                 // 3 nights, only 1 inside: 20,000 counts
  await stay(r2, '2032-01-03', '2032-01-05', 40000);                 // 2 nights inside
  await stay(r1, '2032-01-10', '2032-01-12', 20000, 'cancelled');    // cancelled: must not count
  await stay(r3, '2032-01-02', '2032-01-04', 10000);                 // hotel B: 2 nights

  admin = await makeUser('admin');
  guest = await makeUser('user');
  empA = await makeUser('employee', hotelA);
});

after(async () => {
  await query("DELETE FROM bookings WHERE guest_name = 'DASHTEST Guest'");
  await query("DELETE FROM users WHERE email LIKE 'dashtest-%@example.test'");
  await query("DELETE FROM rooms WHERE property_id IN (SELECT id FROM properties WHERE name LIKE 'DASHTEST %')");
  await query("DELETE FROM properties WHERE name LIKE 'DASHTEST %'");
  await pool.end();
});

test('access: no token is 401, a guest is 403', async () => {
  assert.equal((await api.get(`/api/dashboard?${WINDOW}`)).status, 401);
  assert.equal((await api.get(`/api/dashboard?${WINDOW}`).set(bearer(guest.token))).status, 403);
});

test('validation: missing, reversed, impossible and over-long ranges are 400', async () => {
  const get = (qs) => api.get(`/api/dashboard?${qs}`).set(bearer(admin.token));
  assert.equal((await get('')).status, 400);
  assert.equal((await get('from=2032-01-01')).status, 400);
  assert.equal((await get('from=2032-01-11&to=2032-01-01')).status, 400);
  assert.equal((await get('from=2032-01-01&to=2032-01-01')).status, 400);
  assert.equal((await get('from=2032-02-30&to=2032-03-05')).status, 400);
  assert.equal((await get('from=2032-01-01&to=2034-01-01')).status, 400);
  assert.equal((await get(`${WINDOW}&propertyId=abc`)).status, 400);
});

test('hotel A: occupancy, ADR and RevPAR match the hand calculation', async () => {
  const res = await api.get(`/api/dashboard?${WINDOW}&propertyId=${hotelA}`).set(bearer(admin.token));
  assert.equal(res.status, 200);
  assert.equal(res.body.days, 10);
  assert.equal(res.body.propertyId, hotelA);
  // 2 rooms x 10 nights = 20 available. Sold: 4 + 1 + 2 = 7 (the cancelled stay is ignored).
  // Revenue: 40,000 + 20,000 (1 of 3 nights of 60,000) + 40,000 = 100,000.
  assert.deepEqual(res.body.totals, {
    rooms: 2,
    roomNightsAvailable: 20,
    roomNightsSold: 7,
    revenueInr: 100000,
    occupancyRate: 35,
    adr: 14285.71,
    revpar: 5000,
  });
  assert.equal(res.body.byProperty.length, 1);
});

test('hotel B: one room, one stay', async () => {
  const res = await api.get(`/api/dashboard?${WINDOW}&propertyId=${hotelB}`).set(bearer(admin.token));
  assert.deepEqual(res.body.totals, {
    rooms: 1, roomNightsAvailable: 10, roomNightsSold: 2, revenueInr: 10000, occupancyRate: 20, adr: 5000, revpar: 1000,
  });
});

test('admin without a hotel filter sees every hotel, with a per-hotel breakdown', async () => {
  const res = await api.get(`/api/dashboard?${WINDOW}`).set(bearer(admin.token));
  assert.equal(res.status, 200);
  assert.equal(res.body.propertyId, null);
  assert.ok(res.body.byProperty.length >= 16); // 14 seeded hotels plus the two test hotels
  assert.equal(res.body.totals.roomNightsSold, 9); // 7 + 2
  assert.equal(res.body.totals.revenueInr, 110000);
  const names = res.body.byProperty.map((p) => p.propertyName);
  assert.ok(names.includes('DASHTEST Hotel A') && names.includes('DASHTEST Hotel B'));
});

test('an employee always gets their own hotel, whatever the URL says', async () => {
  const plain = await api.get(`/api/dashboard?${WINDOW}`).set(bearer(empA.token));
  const asking = await api.get(`/api/dashboard?${WINDOW}&propertyId=${hotelB}`).set(bearer(empA.token));
  for (const res of [plain, asking]) {
    assert.equal(res.status, 200);
    assert.equal(res.body.propertyId, hotelA);
    assert.equal(res.body.byProperty.length, 1);
    assert.equal(res.body.totals.roomNightsSold, 7);
    assert.equal(res.body.totals.revenueInr, 100000);
  }
});

test('an empty window gives zeros, never NaN', async () => {
  const res = await api.get(`/api/dashboard?from=2040-01-01&to=2040-01-08&propertyId=${hotelA}`).set(bearer(admin.token));
  assert.equal(res.status, 200);
  assert.equal(res.body.totals.roomNightsSold, 0);
  assert.equal(res.body.totals.occupancyRate, 0);
  assert.equal(res.body.totals.adr, 0);
  assert.equal(res.body.totals.revpar, 0);
});

test('an unknown hotel is 404', async () => {
  const res = await api.get(`/api/dashboard?${WINDOW}&propertyId=999999999`).set(bearer(admin.token));
  assert.equal(res.status, 404);
});