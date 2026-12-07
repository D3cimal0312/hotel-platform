import { z } from 'zod';

const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(100);
const city = z.string().trim().min(2).max(60);
const address = z.string().trim().max(200);
const description = z.string().trim().max(2000);

export const createPropertySchema = z.object({
  name,
  city: city.default('Mumbai'),
  address: address.nullable().default(null),
  description: description.nullable().default(null),
});

//  sending a field we do not know (for example "id") is a 400, not silently ignored.
export const updatePropertySchema = z
  .strictObject({
    name: name.optional(),
    city: city.optional(),
    address: address.nullable().optional(),
    description: description.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });