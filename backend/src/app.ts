import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './lib/errors';
import { generalLimiter } from './middleware/rateLimit';

import authRoutes from './routes/auth';
import dashboardRoutes from './routes/dashboard';
import resourceRoutes from './routes/resources';
import collectionRoutes from './routes/collections';
import tagRoutes from './routes/tags';
import noteRoutes from './routes/notes';
import graphRoutes from './routes/graph';
import searchRoutes from './routes/search';
import rediscoverRoutes from './routes/rediscover';
import analyticsRoutes from './routes/analytics';
import activityRoutes from './routes/activities';
import ioRoutes from './routes/io';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.frontendUrl
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        if (env.allowExtensionOrigins && origin.startsWith('chrome-extension://')) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(generalLimiter);
  app.use(express.json({ limit: '6mb' }));
  app.use(express.urlencoded({ extended: false, limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'WebMemory API',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/collections', collectionRoutes);
  app.use('/api/tags', tagRoutes);
  app.use('/api/notes', noteRoutes);
  app.use('/api/graph', graphRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/rediscover', rediscoverRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/activities', activityRoutes);
  app.use('/api/io', ioRoutes);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  app.use(errorHandler);

  return app;
}
