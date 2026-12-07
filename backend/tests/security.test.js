import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';

const api = request(createApp());
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

after(() => pool.end());

const b64 = (object) => Buffer.from(JSON.stringify(object)).toString('base64url');

const forgedSecret = jwt.sign({ role: 'admin' }, 'a-completely-different-secret-value-123', { subject: '1', expiresIn: '15m' });
const expired = jwt.sign({ role: 'admin' }, config.jwtSecret, { subject: '1', expiresIn: -10 });
const unsigned = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: '1', role: 'admin' })}.`;
const valid = jwt.sign({ role: 'user', propertyId: null }, config.jwtSecret, { subject: '1', expiresIn: '15m' });
const tampered = (() => {
  const [header, , signature] = valid.split('.');
  return `${header}.${b64({ sub: '1', role: 'admin', propertyId: null, exp: 9999999999 })}.${signature}`;
})();

test('forged, expired, unsigned and tampered tokens are all rejected', async () => {
  for (const token of [forgedSecret, expired, unsigned, tampered, 'garbage', '']) {
    const res = await api.get('/api/admin/users').set(bearer(token));
    assert.equal(res.status, 401, `token should be rejected: ${token.slice(0, 20)}`);
  }
});

test('a scheme other than Bearer is rejected', async () => {
  assert.equal((await api.get('/api/auth/me').set('Authorization', `Basic ${valid}`)).status, 401);
});

// A regression net: add a line here whenever you add a protected endpoint.
const PROTECTED = [
  ['get', '/api/auth/me'],
  ['get', '/api/admin/users'],
  ['post', '/api/admin/users'],
  ['patch', '/api/admin/users/1'],
  ['post', '/api/properties'],
  ['patch', '/api/properties/1'],
  ['delete', '/api/properties/1'],
  ['post', '/api/rooms'],
  ['patch', '/api/rooms/1'],
  ['delete', '/api/rooms/1'],
  ['post', '/api/rooms/1/image'],
  ['delete', '/api/rooms/1/image'],
  ['get', '/api/bookings'],
  ['get', '/api/bookings/1'],
  ['post', '/api/bookings'],
  ['patch', '/api/bookings/1'],
  ['get', '/api/dashboard'],
];

test('every protected endpoint refuses a request with no token', async () => {
  for (const [method, path] of PROTECTED) {
    const res = await api[method](path);
    assert.equal(res.status, 401, `${method.toUpperCase()} ${path} should require login`);
  }
});

test('SQL injection attempts are treated as plain text and never cause a 500', async () => {
  const attack = "' OR 1=1; DROP TABLE users; --";
  const login = await api.post('/api/auth/login').send({ email: attack, password: attack });
  assert.equal(login.status, 400);
  const search = await api.get('/api/rooms').query({ type: attack });
  assert.equal(search.status, 400);
  const numeric = await api.get('/api/rooms').query({ propertyId: '1 OR 1=1' });
  assert.equal(numeric.status, 400);
  const users = await api.post('/api/auth/login').send({ email: 'nobody@example.test', password: attack });
  assert.equal(users.status, 401);
  assert.equal((await api.get('/health/db')).body.database, 'up'); // the database is still standing
});