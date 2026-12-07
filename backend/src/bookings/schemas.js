import { z } from 'zod';
import { paginationFields } from '../pagination.js';
import { isoDate } from '../validators.js';

export const BOOKING_STATUSES = ['confirmed', 'checked_in', 'checked_out', 'cancelled'];

export const listBookingsQuery = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  propertyId: z.coerce.number().int().positive().optional(), // honoured for admins only
  ...paginationFields,
});

// There is no price field: the client never tells us what a stay costs.
export const createBookingSchema = z
  .object({
    roomId: z.number().int().positive().max(2147483647),
    checkIn: isoDate,
    checkOut: isoDate,
    guestName: z.string().trim().min(2).max(100).optional(), // staff walk-ins only
  })
  .refine((v) => v.checkOut > v.checkIn, { message: 'checkOut must be after checkIn', path: ['checkOut'] });

export const updateBookingSchema = z.strictObject({ status: z.enum(BOOKING_STATUSES) });