import { Router } from 'express';
import multer from 'multer';
import { asyncHandler } from '../asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole, scopeToProperty } from '../middleware/rbac.js';
import { validate, validateQuery, validateId } from '../middleware/validate.js';
import { createRoomSchema, updateRoomSchema, searchRoomsQuery } from './schemas.js';
import { searchRooms, getRoom, createRoom, updateRoom, deleteRoom } from './service.js';
import { setRoomImage, removeRoomImage, MAX_IMAGE_BYTES } from './images.js';

const router = Router();

// Files are held in memory (max 2 MB, one file) so we can inspect the bytes before saving anything.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } });

// Public search and detail.
router.get('/', validateQuery(searchRoomsQuery),
  asyncHandler(async (req, res) => res.json(await searchRooms(req.validatedQuery))));
router.get('/:id', validateId, asyncHandler(async (req, res) => res.json(await getRoom(req.resourceId))));

// Creating and deleting rooms changes inventory for the whole group: admin only.
router.post('/', authenticate, requireRole('admin'), validate(createRoomSchema),
  asyncHandler(async (req, res) => res.status(201).json(await createRoom(req.body, req.user.id))));

router.delete('/:id', authenticate, requireRole('admin'), validateId,
  asyncHandler(async (req, res) => { await deleteRoom(req.resourceId, req.user.id); res.status(204).end(); }));

// Rates and details: employees for their own hotel, admins for any.
router.patch('/:id', authenticate, requireRole('employee', 'admin'), scopeToProperty, validateId, validate(updateRoomSchema),
  asyncHandler(async (req, res) => res.json(await updateRoom(req.resourceId, req.body, req.scope, req.user.id))));

// Photos: same permissions. Authentication runs BEFORE multer, so strangers cannot make us read uploads.
router.post('/:id/image', authenticate, requireRole('employee', 'admin'), scopeToProperty, validateId, upload.single('image'),
  asyncHandler(async (req, res) => res.json(await setRoomImage(req.resourceId, req.file, req.scope, req.user.id))));

router.delete('/:id/image', authenticate, requireRole('employee', 'admin'), scopeToProperty, validateId,
  asyncHandler(async (req, res) => res.json(await removeRoomImage(req.resourceId, req.scope, req.user.id))));

export { router as roomsRouter };