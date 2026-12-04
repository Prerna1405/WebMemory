import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function toInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const isProduction = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET || (isProduction ? '' : 'webmemory-dev-secret-change-in-production-32chars');

if (isProduction && (!jwtSecret || jwtSecret.length < 24)) {
  throw new Error('JWT_SECRET must be set and at least 24 characters in production.');
}

export const env = {
  port: toInt(process.env.PORT, 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  allowExtensionOrigins: (process.env.ALLOW_EXTENSION_ORIGINS || 'true') === 'true',
  rateLimitWindowMs: toInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMax: toInt(process.env.RATE_LIMIT_MAX, 1000),
  authRateLimitMax: toInt(process.env.AUTH_RATE_LIMIT_MAX, 60),
  metadataRateLimitMax: toInt(process.env.METADATA_RATE_LIMIT_MAX, 60),
};
