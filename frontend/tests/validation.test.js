import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, isRealDate, nightsBetween } from '../src/dates.js';
import { bookingSchema, loginSchema, registerSchema, searchSchema, validate } from '../src/schemas.js';

const TODAY = '2026-12-10';

test('isRealDate accepts real dates and rejects everything else', () => {
  assert.equal(isRealDate('2026-12-20'), true);
  assert.equal(isRealDate('2028-02-29'), true);   // leap day
  assert.equal(isRealDate('2026-02-29'), false);
  assert.equal(isRealDate('2026-02-30'), false);
  assert.equal(isRealDate('20/12/2026'), false);
  assert.equal(isRealDate(''), false);
});

test('addDays and nightsBetween cross month and year boundaries', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(nightsBetween('2026-12-30', '2027-01-02'), 3);
});

test('login: the email is trimmed and lower-cased', () => {
  const { data, errors } = validate(loginSchema, { email: '  Me@Example.COM ', password: 'x' });
  assert.deepEqual(errors, {});
  assert.equal(data.email, 'me@example.com');
});

test('login: missing fields give messages under the right inputs', () => {
  const { data, errors } = validate(loginSchema, { email: 'nope', password: '' });
  assert.equal(data, null);
  assert.equal(errors.email, 'Enter a valid email address');
  assert.equal(errors.password, 'Enter your password');
});

test('register: password length rules match the server', () => {
  assert.equal(validate(registerSchema, { email: 'a@b.co', password: 'short' }).errors.password, 'Password must be at least 8 characters');
  assert.equal(validate(registerSchema, { email: 'a@b.co', password: 'x'.repeat(73) }).errors.password, 'Password must be at most 72 characters');
  assert.equal(validate(registerSchema, { email: 'a@b.co', password: 'long-enough-1' }).data.password, 'long-enough-1');
});

test('booking: a valid stay passes', () => {
  const { data, errors } = validate(bookingSchema(TODAY), { checkIn: '2026-12-20', checkOut: '2026-12-23' });
  assert.deepEqual(errors, {});
  assert.equal(data.checkOut, '2026-12-23');
});

test('booking: the same-day check-in is allowed, a past one is not', () => {
  assert.deepEqual(validate(bookingSchema(TODAY), { checkIn: TODAY, checkOut: '2026-12-11' }).errors, {});
  assert.equal(validate(bookingSchema(TODAY), { checkIn: '2026-12-09', checkOut: '2026-12-11' }).errors.checkIn, 'Check-in cannot be in the past');
});

test('booking: reversed, zero-night and over-long stays are refused', () => {
  const msg = (checkIn, checkOut) => validate(bookingSchema(TODAY), { checkIn, checkOut }).errors.checkOut;
  assert.equal(msg('2026-12-20', '2026-12-18'), 'Check-out must be after check-in');
  assert.equal(msg('2026-12-20', '2026-12-20'), 'Check-out must be after check-in');
  assert.equal(msg('2026-12-20', '2027-01-20'), 'A stay can be at most 30 nights');
  assert.equal(msg('2026-12-20', '2027-01-19'), undefined); // exactly 30 nights is fine
});

test('booking: empty dates are refused', () => {
  const { data, errors } = validate(bookingSchema(TODAY), { checkIn: '', checkOut: '' });
  assert.equal(data, null);
  assert.ok(errors.checkIn);
  assert.ok(errors.checkOut);
});

test('booking: staff must give the guest name, guests do not', () => {
  const stay = { checkIn: '2026-12-20', checkOut: '2026-12-22' };
  assert.equal(validate(bookingSchema(TODAY, { staff: true }), { ...stay, guestName: '' }).errors.guestName, 'Enter the guest\'s name');
  assert.equal(validate(bookingSchema(TODAY, { staff: true }), { ...stay, guestName: 'Asha Rao' }).data.guestName, 'Asha Rao');
  assert.deepEqual(validate(bookingSchema(TODAY), { ...stay, guestName: '' }).errors, {});
});

test('search: empty filters are fine, dates come as a pair, prices must be in order', () => {
  const blank = { propertyId: '', type: '', minRate: '', maxRate: '', checkIn: '', checkOut: '' };
  assert.deepEqual(validate(searchSchema, blank).errors, {});
  assert.equal(validate(searchSchema, { ...blank, checkIn: '2026-12-20' }).errors.checkOut, 'Choose both dates');
  assert.equal(validate(searchSchema, { ...blank, checkIn: '2026-12-20', checkOut: '2026-12-19' }).errors.checkOut, 'Check-out must be after check-in');
  assert.equal(validate(searchSchema, { ...blank, minRate: '5000', maxRate: '1000' }).errors.maxRate, 'The minimum is above the maximum');
  assert.equal(validate(searchSchema, { ...blank, minRate: '-5' }).errors.minRate, 'Enter a positive number');
});

test('search: guests must be a whole number from 1 to 10 when given', () => {
  const blank = { propertyId: '', type: '', minRate: '', maxRate: '', checkIn: '', checkOut: '' };
  assert.deepEqual(validate(searchSchema, { ...blank, minCapacity: '' }).errors, {});
  assert.deepEqual(validate(searchSchema, { ...blank, minCapacity: '4' }).errors, {});
  assert.equal(validate(searchSchema, { ...blank, minCapacity: '0' }).errors.minCapacity, 'Choose 1 to 10 guests');
  assert.equal(validate(searchSchema, { ...blank, minCapacity: '11' }).errors.minCapacity, 'Choose 1 to 10 guests');
  assert.equal(validate(searchSchema, { ...blank, minCapacity: 'abc' }).errors.minCapacity, 'Choose 1 to 10 guests');
});