import { AppError } from '../errors.js';

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError(403, 'You do not have permission to do this'));
  }
  next();
};

export const scopeToProperty = (req, res, next) => {
  if (req.user.role === 'admin') {
    req.scope = {};
    return next();
  }
  if (req.user.role === 'employee') {
    if (!req.user.propertyId) return next(new AppError(403, 'You do not have permission to do this'));
    req.scope = { propertyId: req.user.propertyId };
    return next();
  }
  return next(new AppError(403, 'You do not have permission to do this'));
};
