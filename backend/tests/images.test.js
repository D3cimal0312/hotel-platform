import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool, query } from '../src/db.js';
import { hashPassword } from '../src/auth/passwords.js';
import { filePathFor, deleteImage } from '../src/storage.js';

const api = request(createApp());
const PASSWORD = 'correct-horse-battery';
const newEmail = () => `imgtest-${Math.random().toString(36).slice(2, 10)}@example.test`;
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

// Minimal files: only the first bytes matter, because that is what the server checks.
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(32, 3)]);

const upload = (roomId, token, buffer, filename = 'room.png', contentType = 'image/png', field = 'image') => {
  const req = api.post(`/api/rooms/${roomId}/image`);
  if (token) req.set(bearer(token));
  return req.attach(field, buffer, { filename, contentType });
};

async function makeUser(role, propertyId = null) {
  const email = newEmail();
  await query('INSERT INTO users (email, password_hash, role, property_id) VALUES ($1, $2, $3, $4)',
    [email, await hashPassword(PASSWORD), role, propertyId]);
  const res = await api.post('/api/auth/login').send({ email, password: PASSWORD });
  return { token: res.body.accessToken };
}

let admin, empA, guest, hotelA, hotelB, roomA, roomB;

before(async () => {
  hotelA = (await query("INSERT INTO properties (name) VALUES ('IMGTEST Hotel A') RETURNING id")).rows[0].id;
  hotelB = (await query("INSERT INTO properties (name) VALUES ('IMGTEST Hotel B') RETURNING id")).rows[0].id;
  roomA = (await query("INSERT INTO rooms (property_id, room_number, type, rate_inr) VALUES ($1, 'I1', 'Standard', 5000) RETURNING id", [hotelA])).rows[0].id;
  roomB = (await query("INSERT INTO rooms (property_id, room_number, type, rate_inr) VALUES ($1, 'I1', 'Standard', 5000) RETURNING id", [hotelB])).rows[0].id;
  admin = await makeUser('admin');
  guest = await makeUser('user');
  empA = await makeUser('employee', hotelA);
});

after(async () => {
  const hotels = "SELECT id FROM properties WHERE name LIKE 'IMGTEST %'";
  const { rows } = await query(`SELECT image_url FROM rooms WHERE property_id IN (${hotels})`);
  for (const r of rows) await deleteImage(r.image_url);
  await query(`DELETE FROM rooms WHERE property_id IN (${hotels})`);
  await query("DELETE FROM users WHERE email LIKE 'imgtest-%@example.test'");
  await query("DELETE FROM properties WHERE name LIKE 'IMGTEST %'");
  await pool.end();
});

test('an admin can upload a PNG; it is saved under a random name and served publicly', async () => {
  const res = await upload(roomA, admin.token, PNG, 'my holiday photo.png');
  assert.equal(res.status, 200);
  assert.match(res.body.imageUrl, /^\/uploads\/[0-9a-f-]+\.png$/);
  assert.ok(!res.body.imageUrl.includes('holiday'));
  assert.ok(fs.existsSync(filePathFor(res.body.imageUrl)));

  const served = await api.get(res.body.imageUrl);
  assert.equal(served.status, 200);
  assert.equal(served.headers['content-type'], 'image/png');
  assert.equal(served.headers['cross-origin-resource-policy'], 'cross-origin');
});

test('the file type comes from the contents, not the file name', async () => {
  const res = await upload(roomA, admin.token, JPEG, 'actually-a-jpeg.png', 'image/png');
  assert.equal(res.status, 200);
  assert.match(res.body.imageUrl, /\.jpg$/);
  const webp = await upload(roomA, admin.token, WEBP, 'x.webp', 'image/webp');
  assert.equal(webp.status, 200);
  assert.match(webp.body.imageUrl, /\.webp$/);
});

test('replacing a photo deletes the old file', async () => {
  const first = await upload(roomA, admin.token, PNG);
  const second = await upload(roomA, admin.token, JPEG, 'b.jpg', 'image/jpeg');
  assert.notEqual(first.body.imageUrl, second.body.imageUrl);
  assert.equal(fs.existsSync(filePathFor(first.body.imageUrl)), false);
  assert.equal(fs.existsSync(filePathFor(second.body.imageUrl)), true);
});

test('files that are not real images are rejected and the room is unchanged', async () => {
  const before = (await api.get(`/api/rooms/${roomA}`)).body.imageUrl;
  assert.equal((await upload(roomA, admin.token, Buffer.from('this is plain text, not an image'), 'fake.png')).status, 400);
  assert.equal((await upload(roomA, admin.token, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'x.svg', 'image/svg+xml')).status, 400);
  assert.equal((await api.get(`/api/rooms/${roomA}`)).body.imageUrl, before);
});

test('oversized files, a wrong field name and a missing file are rejected', async () => {
  const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 + 10)]);
  assert.equal((await upload(roomA, admin.token, big)).status, 413);
  assert.equal((await upload(roomA, admin.token, PNG, 'room.png', 'image/png', 'photo')).status, 400);
  assert.equal((await api.post(`/api/rooms/${roomA}/image`).set(bearer(admin.token))).status, 400);
});

test('permissions: no token 401, guest 403, employee 200 at their hotel and 404 at another', async () => {
  assert.equal((await upload(roomA, null, PNG)).status, 401);
  assert.equal((await upload(roomA, guest.token, PNG)).status, 403);
  assert.equal((await upload(roomA, empA.token, PNG)).status, 200);
  assert.equal((await upload(roomB, empA.token, PNG)).status, 404);
  assert.equal((await upload(roomB, admin.token, PNG)).status, 200);
});

test('unknown or malformed room ids', async () => {
  assert.equal((await upload(999999999, admin.token, PNG)).status, 404);
  assert.equal((await upload('abc', admin.token, PNG)).status, 400);
});

test('removing a photo clears the room and deletes the file', async () => {
  const set = await upload(roomA, admin.token, PNG);
  const del = await api.delete(`/api/rooms/${roomA}/image`).set(bearer(admin.token));
  assert.equal(del.status, 200);
  assert.equal(del.body.imageUrl, null);
  assert.equal(fs.existsSync(filePathFor(set.body.imageUrl)), false);

  assert.equal((await api.delete(`/api/rooms/${roomB}/image`).set(bearer(empA.token))).status, 404);
  assert.equal((await api.delete(`/api/rooms/${roomA}/image`).set(bearer(guest.token))).status, 403);
});