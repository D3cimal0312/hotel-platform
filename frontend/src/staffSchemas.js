import { z } from 'zod';
import { addDays, isRealDate, nightsBetween } from './dates.js';

export const ROOM_TYPES = ['Standard', 'Superior', 'Deluxe', 'Suite'];
export const ROLES = ['user', 'employee', 'admin'];

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));
const optionalText = (max) =>
  z.string().trim().max(max, `At most ${max} characters`).transform((v) => (v === '' ? null : v));

// ---- rooms. Form fields are text, so numbers are checked and then converted.
export const roomSchema = z.object({
  roomNumber: z.string().trim().min(1, 'Enter a room number').max(10, 'At most 10 characters'),
  type: z.string().refine((v) => ROOM_TYPES.includes(v), 'Choose a room type'),
  rateInr: z.string().trim()
    .refine((v) => v !== '' && Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= 1_000_000, 'Enter a rate between 1 and 1,000,000')
    .transform(Number),
  capacity: z.string().trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 10, 'Capacity must be a whole number from 1 to 10')
    .transform(Number),
});

export const createRoomSchema = roomSchema.extend({
  propertyId: z.string().min(1, 'Choose a hotel').transform(Number),
});

// ---- hotels
export const propertySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'At most 100 characters'),
  city: z.string().trim().min(2, 'City must be at least 2 characters').max(60, 'At most 60 characters'),
  address: optionalText(200),
  description: optionalText(2000),
});

// ---- users. An employee needs a hotel; everyone else must not have one (the server and database agree).
const roleField = z.string().refine((v) => ROLES.includes(v), 'Choose a role');
const staffRule = (v) => (v.role === 'employee') === (v.propertyId !== '');
const staffRuleError = { message: 'An employee needs a hotel; other roles must not have one', path: ['propertyId'] };
const toApiHotel = (v) => ({ ...v, propertyId: v.propertyId === '' ? null : Number(v.propertyId) });

export const createUserSchema = z
  .object({
    email,
    password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password must be at most 72 characters'),
    role: roleField,
    propertyId: z.string(),
  })
  .refine(staffRule, staffRuleError)
  .transform(toApiHotel);

export const updateUserSchema = z
  .object({ role: roleField, propertyId: z.string() })
  .refine(staffRule, staffRuleError)
  .transform(toApiHotel);

// ---- dashboard range. "until" is the last day included.
export const rangeSchema = z
  .object({
    from: z.string().refine(isRealDate, 'Choose a start date'),
    until: z.string().refine(isRealDate, 'Choose an end date'),
    propertyId: z.string(),
  })
  .refine((v) => v.until >= v.from, { message: 'The end date cannot be before the start date', path: ['until'] })
  .refine((v) => nightsBetween(v.from, addDays(v.until, 1)) <= 366, { message: 'The range can be at most 366 days', path: ['until'] });