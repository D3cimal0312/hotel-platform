import { z } from 'zod';
import { isoDate } from '../validators.js';
import { nightsBetween } from '../cleaning/index.js';

export const dashboardQuery = z
  .object({
    from: isoDate,
    to: isoDate,
    propertyId: z.coerce.number().int().positive().optional(), // admins only; employees are pinned by their token
  })
  .refine((v) => v.to > v.from, { message: 'to must be after from', path: ['to'] })
  .refine((v) => nightsBetween(v.from, v.to) <= 366, { message: 'The range can be at most 366 days', path: ['to'] });