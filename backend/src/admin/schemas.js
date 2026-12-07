import { z } from 'zod';
import { paginationFields } from '../pagination.js';

export const USER_ROLES = ['user', 'employee', 'admin'];

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');
const role = z.enum(USER_ROLES);
const propertyId = z.number().int().positive().max(2147483647);

const isNil = (value) => value === null || value === undefined;

const checkRoleAndHotel = (value, ctx) => {
  if (value.role === 'employee' && isNil(value.propertyId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Employees must be assigned to a hotel', path: ['propertyId'] });
  }
  if (value.role !== 'employee' && !isNil(value.propertyId)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Only employees belong to a hotel', path: ['propertyId'] });
  }
};

export const listUsersQuery = z.object({
  role: role.optional(),
  ...paginationFields,
});

export const createUserSchema = z
  .object({
    email,
    password,
    role,
    propertyId: propertyId.nullable().optional(),
  })
  .superRefine(checkRoleAndHotel);

export const updateUserSchema = z
  .strictObject({
    email: email.optional(),
    password: password.optional(),
    role: role.optional(),
    propertyId: propertyId.nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (Object.keys(value).length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Provide at least one field to update' });
    }
    checkRoleAndHotel(value, ctx);
  });
