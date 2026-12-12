import 'dotenv/config';
import { parseOrigins, productionProblems } from './configRules.js';

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const env = process.env.NODE_ENV || 'development';
const inTests = Boolean(process.env.NODE_TEST_CONTEXT);

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');

const databaseUrl = required('DATABASE_URL');
const corsOrigins = parseOrigins(process.env.CORS_ORIGIN ?? (env === 'production' ? '' : 'http://localhost:5173'));
// Tests always use the local disk, even if Cloudinary is configured in .env.
const cloudinaryUrl = inTests ? '' : (process.env.CLOUDINARY_URL ?? '');

// The live server refuses to start with an unsafe setup, instead of running quietly with it.
if (env === 'production') {
  const problems = productionProblems({ origins: corsOrigins, cloudinaryUrl, databaseUrl });
  if (problems.length > 0) throw new Error(`Unsafe production configuration:\n- ${problems.join('\n- ')}`);
}

export const config = {
  env,
  port: Number(process.env.PORT) || 4000,
  corsOrigins,
  databaseUrl,
  usdInr: Number(process.env.USD_INR) || 83,
  jwtSecret,
  accessTtl: '15m',
  refreshTtlDays: 7,
  bcryptCost: Number(process.env.BCRYPT_COST) || (inTests ? 4 : 12),
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT) || (inTests ? 100000 : 20),
  cloudinaryUrl,
  dbPoolMax: Number(process.env.DB_POOL_MAX) || 5,
};