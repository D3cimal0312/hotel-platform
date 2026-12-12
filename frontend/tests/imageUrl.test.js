import test from 'node:test';
import assert from 'node:assert/strict';
import { cloudinaryVariant, isCloudinary, resolveImageUrl } from '../src/imageUrl.js';

const URL1 = 'https://res.cloudinary.com/demo/image/upload/v1712345678/hotel-platform/3f2a-uuid.jpg';

test('resolveImageUrl handles paths, full addresses and nothing', () => {
  assert.equal(resolveImageUrl('/uploads/a.jpg', ''), '/uploads/a.jpg');
  assert.equal(resolveImageUrl('/uploads/a.jpg', 'https://api.example'), 'https://api.example/uploads/a.jpg');
  assert.equal(resolveImageUrl(URL1, 'https://api.example'), URL1);
  assert.equal(resolveImageUrl(null, 'https://api.example'), null);
});

test('isCloudinary recognises only Cloudinary image addresses', () => {
  assert.equal(isCloudinary(URL1), true);
  assert.equal(isCloudinary('/uploads/a.jpg'), false);
  assert.equal(isCloudinary('https://evil.example/image/upload/a.jpg'), false);
  assert.equal(isCloudinary(null), false);
});

test('cloudinaryVariant: AVIF and automatic formats, resized, before the version', () => {
  assert.equal(cloudinaryVariant(URL1, { width: 480, format: 'avif' }),
    'https://res.cloudinary.com/demo/image/upload/q_auto,c_limit,w_480/v1712345678/hotel-platform/3f2a-uuid.avif');
  assert.equal(cloudinaryVariant(URL1, { width: 960 }),
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_960/v1712345678/hotel-platform/3f2a-uuid');
});

test('cloudinaryVariant works without a version segment', () => {
  assert.equal(cloudinaryVariant('https://res.cloudinary.com/demo/image/upload/hotel-platform/x.webp', { width: 192, format: 'avif' }),
    'https://res.cloudinary.com/demo/image/upload/q_auto,c_limit,w_192/hotel-platform/x.avif');
});