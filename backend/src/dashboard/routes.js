import { Router } from 'express';
import { asyncHandler } from '../asyncHandler.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole, scopeToProperty } from '../middleware/rbac.js';
import { validateQuery } from '../middleware/validate.js';
import { dashboardQuery } from './schemas.js';
import { getDashboard } from './service.js';

const router = Router();

router.get('/', authenticate, requireRole('employee', 'admin'), scopeToProperty, validateQuery(dashboardQuery),
  asyncHandler(async (req, res) => {
    const { from, to, propertyId } = req.validatedQuery;
    // The token's hotel always wins: for employees req.scope.propertyId overrides anything in the URL.
    res.json(await getDashboard({ from, to, propertyId: req.scope.propertyId ?? propertyId }));
  }));

export { router as dashboardRouter };