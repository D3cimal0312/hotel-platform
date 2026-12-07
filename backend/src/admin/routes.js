import { Router } from 'express';
import { asyncHandler } from '../asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

router.get('/ping', asyncHandler(async (req, res) => {
  res.json({ status: 'ok', adminId: req.user.id });
}));

export { router as adminRouter };
