import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { query } from './db.js';
import { AppError } from './errors.js';
import { uploadDir } from './storage.js';
import { authRouter } from './auth/routes.js';
import { adminRouter } from './admin/routes.js';
import { propertiesRouter } from './properties/routes.js';
import { roomsRouter } from './rooms/routes.js';
import { bookingsRouter } from './bookings/routes.js';
import { dashboardRouter } from './dashboard/routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // behind Render's proxy, so req.ip is the real client
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigins })); // only the listed front-end addresses
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  // Public runtime settings the front end needs, e.g. the USD/INR rate used for price display.
  app.get('/api/config', (req, res) => res.json({ usdInr: config.usdInr }));
  app.get('/health/db', async (req, res) => {
    try {
      await query('SELECT 1');
      res.json({ status: 'ok', database: 'up' });
    } catch {
      res.status(503).json({ status: 'error', database: 'down' });
    }
  });

  // Local room photos: public, and allowed to be embedded by a front end on another origin.
  app.use('/uploads', (req, res, next) => {
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  }, express.static(uploadDir, { index: false }));

  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/properties', propertiesRouter);
  app.use('/api/rooms', roomsRouter);
  app.use('/api/bookings', bookingsRouter);
  app.use('/api/dashboard', dashboardRouter);

  app.use((req, res, next) => next(new AppError(404, 'Not found')));
  app.use(errorHandler); 
  return app;
}