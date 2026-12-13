import { z } from 'zod';
import { isRealDate, nightsBetween } from './dates.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address'));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});

export const registerSchema = z.object({
  email,
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
});

const date = z.string().refine(isRealDate, 'Choose a date');

export function bookingSchema(today, { staff = false } = {}) {
  return z
    .object({
      checkIn: date,
      checkOut: date,
      guestName: staff
        ? z.string().trim().min(2, 'Enter the guest\'s name').max(100)
        : z.string().optional(),
    })
    .refine((v) => v.checkIn >= today, { message: 'Check-in cannot be in the past', path: ['checkIn'] })
    .refine((v) => v.checkOut > v.checkIn, { message: 'Check-out must be after check-in', path: ['checkOut'] })
    .refine((v) => nightsBetween(v.checkIn, v.checkOut) <= 30, { message: 'A stay can be at most 30 nights', path: ['checkOut'] });
}

// Search fields stay as text, because that is what form inputs hold.
const optionalDate = z.string().refine((v) => v === '' || isRealDate(v), 'Choose a valid date');
const optionalMoney = z.string().refine((v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0), 'Enter a positive number');

export const searchSchema = z
  .object({
    propertyId: z.string(),
    type: z.string(),
    minCapacity: z.string().optional().refine((v) => v === undefined || v === '' || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 10), 'Choose 1 to 10 guests'),
    
    minRate: optionalMoney,
    maxRate: optionalMoney,
    checkIn: optionalDate,
    checkOut: optionalDate,
  })
  .refine((v) => (v.checkIn === '') === (v.checkOut === ''), { message: 'Choose both dates', path: ['checkOut'] })
  .refine((v) => !v.checkIn || v.checkOut > v.checkIn, { message: 'Check-out must be after check-in', path: ['checkOut'] })
  .refine((v) => v.minRate === '' || v.maxRate === '' || Number(v.minRate) <= Number(v.maxRate), {
    message: 'The minimum is above the maximum',
    path: ['maxRate'],
  });

// { data, errors }: data is null when anything is wrong; errors maps field name to its first message.
export function validate(schema, values) {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data, errors: {} };
  const errors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || '_form';
    if (!errors[key]) errors[key] = issue.message;
  }
  return { data: null, errors };
}