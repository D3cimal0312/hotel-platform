import { Router } from 'express';
import { asyncHandler } from '../asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { validate, validateId } from '../middleware/validate.js';
import { createPropertySchema, updatePropertySchema } from './schemas.js';
import { listProperties, getProperty, createProperty, updateProperty, deleteProperty } from './service.js';

const router = Router();

// Public anyone : guests browse hotels without an account.
router.get('/', asyncHandler(async (req, res) => res.json(await listProperties())));
router.get('/:id', validateId, asyncHandler(async (req, res) => res.json(await getProperty(req.resourceId))));

// Admin only  :
router.post('/', authenticate, requireRole('admin'), validate(createPropertySchema),
  asyncHandler(async (req, res) => res.status(201).json(await createProperty(req.body, req.user.id))));

router.patch('/:id', authenticate, requireRole('admin'), validateId, validate(updatePropertySchema),
  asyncHandler(async (req, res) => res.json(await updateProperty(req.resourceId, req.body, req.user.id))));

router.delete('/:id', authenticate, requireRole('admin'), validateId,
  asyncHandler(async (req, res) => { await deleteProperty(req.resourceId, req.user.id); res.status(204).end(); }));

export { router as propertiesRouter };