import { z } from 'zod';
import { paginationFields } from '../pagination.js';
import { isoDate } from '../validators.js';

export const ROOM_TYPES = ['Standard', 'Superior', 'Deluxe', 'Suite'];

const roomNumber = z.string().trim().min(1).max(10);
const type = z.enum(ROOM_TYPES);
const rateInr = z.number().positive('Rate must be greater than 0').max(1000000);
const capacity = z.number().int().min(1).max(10);

export const createRoomSchema = z.object({
  propertyId: z.number().int().positive(),
  roomNumber,
  type,
  rateInr,
  capacity: capacity.default(2),
});

// propertyId is deliberately not updatable, and strictObject rejects it with a 400.
export const updateRoomSchema = z
  .strictObject({
    roomNumber: roomNumber.optional(),
    type: type.optional(),
    rateInr: rateInr.optional(),
    capacity: capacity.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export const searchRoomsQuery = z
  .object({
    propertyId: z.coerce.number().int().positive().optional(),
    type: type.optional(),
    minRate: z.coerce.number().min(0).optional(),
    maxRate: z.coerce.number().min(0).optional(),
    minCapacity: z.coerce.number().int().min(1).optional(),
    checkIn: isoDate.optional(),
    checkOut: isoDate.optional(),
    ...paginationFields,
  })
  .refine((v) => (v.checkIn === undefined) === (v.checkOut === undefined), {
    message: 'Provide both checkIn and checkOut',
    path: ['checkIn'],
  })
  .refine((v) => !v.checkIn || v.checkOut > v.checkIn, {
    message: 'checkOut must be after checkIn',
    path: ['checkOut'],
  });