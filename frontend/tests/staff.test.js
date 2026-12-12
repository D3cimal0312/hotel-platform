import test from 'node:test';
import assert from 'node:assert/strict';
import { checkImageFile, MAX_IMAGE_BYTES } from '../src/imageCheck.js';
import { presetRange } from '../src/ranges.js';
import { validate } from '../src/schemas.js';
import { createRoomSchema, createUserSchema, propertySchema, rangeSchema, roomSchema, updateUserSchema } from '../src/staffSchemas.js';

// ---------- rooms
test('room: valid input is trimmed and numbers are converted', () => {
  const { data, errors } = validate(roomSchema, { roomNumber: ' 301 ', type: 'Deluxe', rateInr: '9500', capacity: '2' });
  assert.deepEqual(errors, {});
  assert.deepEqual(data, { roomNumber: '301', type: 'Deluxe', rateInr: 9500, capacity: 2 });
});

test('room: each bad field gets its own message', () => {
  const { data, errors } = validate(roomSchema, { roomNumber: '', type: '', rateInr: '0', capacity: '11' });
  assert.equal(data, null);
  assert.equal(errors.roomNumber, 'Enter a room number');
  assert.equal(errors.type, 'Choose a room type');
  assert.equal(errors.rateInr, 'Enter a rate between 1 and 1,000,000');
  assert.equal(errors.capacity, 'Capacity must be a whole number from 1 to 10');
});

test('room: rates and capacities at and beyond the limits', () => {
  const check = (rateInr, capacity) => validate(roomSchema, { roomNumber: '1', type: 'Suite', rateInr, capacity });
  assert.equal(check('1000000', '10').data.rateInr, 1_000_000);
  assert.ok(check('1000001', '2').errors.rateInr);
  assert.ok(check('abc', '2').errors.rateInr);
  assert.ok(check('-5', '2').errors.rateInr);
  assert.ok(check('5000', '2.5').errors.capacity);
  assert.ok(check('5000', '0').errors.capacity);
  assert.ok(check('5000', '').errors.capacity);
});

test('room: creating also needs a hotel, as a number', () => {
  const base = { roomNumber: '1', type: 'Standard', rateInr: '5000', capacity: '2' };
  assert.equal(validate(createRoomSchema, { ...base, propertyId: '' }).errors.propertyId, 'Choose a hotel');
  assert.equal(validate(createRoomSchema, { ...base, propertyId: '7' }).data.propertyId, 7);
});

// ---------- hotels
test('hotel: empty optional fields become null', () => {
  const { data } = validate(propertySchema, { name: 'Harbour One', city: 'Mumbai', address: '', description: '  ' });
  assert.equal(data.address, null);
  assert.equal(data.description, null);
});

test('hotel: name and city length rules', () => {
  const { errors } = validate(propertySchema, { name: 'A', city: 'B', address: '', description: '' });
  assert.equal(errors.name, 'Name must be at least 2 characters');
  assert.equal(errors.city, 'City must be at least 2 characters');
});

// ---------- users
test('create user: an employee needs a hotel', () => {
  const body = { email: 'Desk@Harbour.test', password: 'long-enough-1', role: 'employee' };
  assert.equal(validate(createUserSchema, { ...body, propertyId: '' }).errors.propertyId, 'An employee needs a hotel; other roles must not have one');
  const ok = validate(createUserSchema, { ...body, propertyId: '3' });
  assert.equal(ok.data.propertyId, 3);
  assert.equal(ok.data.email, 'desk@harbour.test');
});

test('create user: users and admins must not have a hotel', () => {
  const body = { email: 'a@b.co', password: 'long-enough-1' };
  assert.ok(validate(createUserSchema, { ...body, role: 'admin', propertyId: '3' }).errors.propertyId);
  assert.equal(validate(createUserSchema, { ...body, role: 'admin', propertyId: '' }).data.propertyId, null);
  assert.equal(validate(createUserSchema, { ...body, role: 'user', propertyId: '' }).data.propertyId, null);
});

test('create user: bad email, short password and unknown role', () => {
  const { errors } = validate(createUserSchema, { email: 'nope', password: 'short', role: 'boss', propertyId: '' });
  assert.equal(errors.email, 'Enter a valid email address');
  assert.equal(errors.password, 'Password must be at least 8 characters');
  assert.equal(errors.role, 'Choose a role');
});

test('update user: role and hotel are always checked together', () => {
  assert.ok(validate(updateUserSchema, { role: 'employee', propertyId: '' }).errors.propertyId);
  assert.deepEqual(validate(updateUserSchema, { role: 'user', propertyId: '' }).data, { role: 'user', propertyId: null });
  assert.deepEqual(validate(updateUserSchema, { role: 'employee', propertyId: '5' }).data, { role: 'employee', propertyId: 5 });
});

// ---------- dashboard range
test('range: a normal range and a single day are valid', () => {
  assert.deepEqual(validate(rangeSchema, { from: '2026-12-01', until: '2026-12-31', propertyId: '' }).errors, {});
  assert.deepEqual(validate(rangeSchema, { from: '2026-12-01', until: '2026-12-01', propertyId: '' }).errors, {});
});

test('range: end before start, missing dates and impossible dates', () => {
  assert.equal(validate(rangeSchema, { from: '2026-12-10', until: '2026-12-01', propertyId: '' }).errors.until, 'The end date cannot be before the start date');
  assert.equal(validate(rangeSchema, { from: '', until: '2026-12-01', propertyId: '' }).errors.from, 'Choose a start date');
  assert.equal(validate(rangeSchema, { from: '2026-02-30', until: '2026-03-05', propertyId: '' }).errors.from, 'Choose a start date');
});

test('range: 366 days is the limit, matching the server', () => {
  assert.deepEqual(validate(rangeSchema, { from: '2026-01-01', until: '2027-01-01', propertyId: '' }).errors, {});
  assert.equal(validate(rangeSchema, { from: '2026-01-01', until: '2027-01-02', propertyId: '' }).errors.until, 'The range can be at most 366 days');
});

test('presets: last 30 days, next 30 days and this month', () => {
  assert.deepEqual(presetRange('last30', '2026-12-08'), { from: '2026-11-09', until: '2026-12-08' });
  assert.deepEqual(presetRange('next30', '2026-12-08'), { from: '2026-12-08', until: '2027-01-06' });
  assert.deepEqual(presetRange('month', '2026-12-08'), { from: '2026-12-01', until: '2026-12-31' });
  assert.deepEqual(presetRange('month', '2027-01-15'), { from: '2027-01-01', until: '2027-01-31' });
  assert.deepEqual(presetRange('month', '2028-02-10'), { from: '2028-02-01', until: '2028-02-29' }); // leap year
  assert.throws(() => presetRange('forever', '2026-12-08'));
});

// ---------- images
test('image check: type and size limits', () => {
  assert.equal(checkImageFile({ type: 'image/png', size: 1000 }), '');
  assert.equal(checkImageFile({ type: 'image/webp', size: MAX_IMAGE_BYTES }), '');
  assert.equal(checkImageFile({ type: 'image/jpeg', size: MAX_IMAGE_BYTES + 1 }), 'The image must be 2 MB or smaller');
  assert.equal(checkImageFile({ type: 'image/svg+xml', size: 100 }), 'Use a PNG, JPEG or WebP image');
  assert.equal(checkImageFile({ type: 'application/pdf', size: 100 }), 'Use a PNG, JPEG or WebP image');
  assert.equal(checkImageFile(undefined), 'Choose an image');
});