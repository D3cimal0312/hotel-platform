import { z } from 'zod';
import { parseDate } from './cleaning/index.js';

// Strict YYYY-MM-DD that must also be a real calendar date (rejects 2026-02-31).
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((v) => parseDate(v) === v, 'Enter a real calendar date');