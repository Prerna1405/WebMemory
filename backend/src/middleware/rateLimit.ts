import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const skipInTest = () => env.nodeEnv === 'test';

export const generalLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: { error: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' },
});

export const authLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: { error: 'Too many authentication attempts. Please try again later.', code: 'RATE_LIMITED' },
});

export const metadataLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.metadataRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: { error: 'Metadata fetch limit reached. Please try again shortly.', code: 'RATE_LIMITED' },
});
