import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOrigins, productionProblems } from '../src/configRules.js';
import { publicIdFromUrl } from '../src/cloudinaryUrl.js';

test('parseOrigins: splits, trims and drops trailing slashes and blanks', () => {
  assert.deepEqual(parseOrigins('https://a.app/, https://b.app ,'), ['https://a.app', 'https://b.app']);
  assert.deepEqual(parseOrigins(''), []);
  assert.deepEqual(parseOrigins(undefined), []);
});

test('productionProblems: a correct setup has none', () => {
  assert.deepEqual(productionProblems({ origins: ['https://hotel.vercel.app'], cloudinaryUrl: 'cloudinary://k:s@c', databaseUrl: 'postgresql://u:p@ep-x.neon.tech/db' }), []);
});

test('productionProblems: reports every problem', () => {
  const problems = productionProblems({ origins: ['*', 'http://hotel.app'], cloudinaryUrl: '', databaseUrl: 'postgresql://u:p@localhost/db' });
  assert.equal(problems.length, 4);
  assert.ok(problems.some((p) => p.includes('must not be *')));
  assert.ok(problems.some((p) => p.includes('https')));
  assert.ok(problems.some((p) => p.includes('CLOUDINARY_URL')));
  assert.ok(problems.some((p) => p.includes('localhost')));
});

test('productionProblems: no origin at all is a problem', () => {
  assert.ok(productionProblems({ origins: [], cloudinaryUrl: 'x', databaseUrl: 'postgresql://u:p@host/db' }).length >= 1);
});

test('publicIdFromUrl: with and without a version segment', () => {
  assert.equal(publicIdFromUrl('https://res.cloudinary.com/demo/image/upload/v1712345678/hotel-platform/3f2a-uuid.jpg'), 'hotel-platform/3f2a-uuid');
  assert.equal(publicIdFromUrl('https://res.cloudinary.com/demo/image/upload/hotel-platform/abc.webp'), 'hotel-platform/abc');
});

test('publicIdFromUrl: other hosts, local paths and garbage give null', () => {
  assert.equal(publicIdFromUrl('https://evil.example/image/upload/v1/x.jpg'), null);
  assert.equal(publicIdFromUrl('/uploads/abc.png'), null);
  assert.equal(publicIdFromUrl('not a url'), null);
  assert.equal(publicIdFromUrl(''), null);
});