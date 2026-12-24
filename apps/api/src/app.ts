import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { apiRouter } from './routes.js';

/** Builds the Express application without listening (used by server and tests). */
export function createApp(): Express {
  const config = env();
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/api/v1/health' },
    }),
  );
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.CORS_ORIGINS.includes(origin)),
      credentials: false,
      allowedHeaders: [
        'Authorization',
        'Content-Type',
        'Idempotency-Key',
        'X-Request-Id',
        'If-Match',
      ],
      exposedHeaders: [
        'X-Request-Id',
        'RateLimit',
        'RateLimit-Policy',
        'Retry-After',
        // Read by the web app on another origin (checkout replay, CSV export).
        'Idempotent-Replayed',
        'X-Export-Truncated',
        'Content-Disposition',
      ],
    }),
  );
  app.use(
    express.json({
      limit: '100kb',
      // Keep the exact bytes for webhook signature checks.
      verify: (req, _res, buf) => {
        if (req.url?.startsWith('/api/v1/webhooks/'))
          (req as typeof req & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );

  app.use('/api/v1', apiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
