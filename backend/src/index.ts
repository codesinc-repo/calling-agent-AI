import cors from 'cors';
import express from 'express';
import pinoHttp from 'pino-http';
import { config } from './config.js';
import { logger } from './logger.js';
import { authRouter } from './routes/auth.js';
import { dashboardRouter } from './routes/dashboard.js';
import { integrationsRouter } from './routes/integrations.js';
import { vapiRouter } from './routes/vapi.js';
import { voiceRouter } from './routes/voice.js';
import { webhooksRouter } from './routes/webhooks.js';
import { clerkAuth } from './services/auth.js';

const app = express();

app.use(
  cors({
    origin: config.NODE_ENV === 'development' ? true : [config.PUBLIC_BASE_URL],
    credentials: true,
  }),
);

app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
    },
  }),
);
app.use(pinoHttp({ logger }));

// Clerk auth runs on every request; downstream routes decide whether to require it.
app.use(clerkAuth);

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'ringhand-backend', ts: new Date().toISOString() });
});

app.use('/auth', authRouter);
app.use('/voice', voiceRouter);
app.use('/vapi', vapiRouter);
app.use('/webhooks', webhooksRouter);
app.use('/dashboard', dashboardRouter);
app.use('/integrations', integrationsRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error({ err }, 'unhandled request error');
  res.status(500).json({ error: 'internal_error' });
});

app.listen(config.PORT, () => {
  logger.info(`RingHand backend listening on :${config.PORT}`);
});
