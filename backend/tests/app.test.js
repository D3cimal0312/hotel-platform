import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { AppError } from '../src/errors.js';

const api = request(createApp());

after(() => pool.end());

function fakeRes() {
  return {
    headersSent: false,
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}
const req = { method: 'GET', path: '/x' };

test('health endpoints report the API and the database', async () => {
  assert.deepEqual((await api.get('/health')).body, { status: 'ok' });
  const db = await api.get('/health/db');
  assert.equal(db.status, 200);
  assert.equal(db.body.database, 'up');
});

test('an unknown route is a JSON 404, not an HTML page', async () => {
  const res = await api.get('/api/nothing-here');
  assert.equal(res.status, 404);
  assert.match(res.headers['content-type'], /json/);
  assert.deepEqual(res.body, { error: 'Not found' });
});

test('security headers are set and the framework is not advertised', async () => {
  const res = await api.get('/health');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-powered-by'], undefined);
});

test('CORS allows only the configured front-end origins', async () => {
  const allowed = await api.get('/health').set('Origin', config.corsOrigins[0]);
  assert.equal(allowed.headers['access-control-allow-origin'], config.corsOrigins[0]);
  const blocked = await api.get('/health').set('Origin', 'https://evil.example');
  assert.equal(blocked.headers['access-control-allow-origin'], undefined);
});

test('an oversized JSON body is rejected with 413', async () => {
  const res = await api.post('/api/auth/login').send({ email: 'a@example.test', password: 'x'.repeat(200000) });
  assert.equal(res.status, 413);
});

test('errorHandler: unexpected errors return a generic 500 and leak nothing', () => {
  const res = fakeRes();
  errorHandler(new Error('connection to db-secret-host failed'), req, res, () => {});
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: 'Internal server error' });
  assert.ok(!JSON.stringify(res.body).includes('secret'));
});

test('errorHandler: AppError keeps its status and message', () => {
  const res = fakeRes();
  errorHandler(new AppError(409, 'Already exists'), req, res, () => {});
  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, { error: 'Already exists' });
});

test('errorHandler: upload errors become 413 or 400', () => {
  const tooBig = fakeRes();
  errorHandler(Object.assign(new Error('x'), { name: 'MulterError', code: 'LIMIT_FILE_SIZE' }), req, tooBig, () => {});
  assert.equal(tooBig.statusCode, 413);
  const other = fakeRes();
  errorHandler(Object.assign(new Error('x'), { name: 'MulterError', code: 'LIMIT_UNEXPECTED_FILE' }), req, other, () => {});
  assert.equal(other.statusCode, 400);
});