import { Router } from 'express';
import { asyncHandler } from '../asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { validate, validateQuery, validateId } from '../middleware/validate.js';
import { listBookingsQuery, createBookingSchema, updateBookingSchema } from './schemas.js';
import { listBookings, getBooking, createBooking, changeStatus } from './service.js';

const router = Router();
router.use(authenticate);

router.get('/', validateQuery(listBookingsQuery),
  asyncHandler(async (req, res) => res.json(await listBookings(req.user, req.validatedQuery))));

router.get('/:id', validateId,
  asyncHandler(async (req, res) => res.json(await getBooking(req.user, req.resourceId))));

router.post('/', validate(createBookingSchema),
  asyncHandler(async (req, res) => res.status(201).json(await createBooking(req.user, req.body))));

router.patch('/:id', validateId, validate(updateBookingSchema),
  asyncHandler(async (req, res) => res.json(await changeStatus(req.user, req.resourceId, req.body.status))));

export { router as bookingsRouter };