import cookieParser from 'cookie-parser';
import express, { Router } from 'express';
import { errorHandler, unknownEndpoint } from './lib/errors.js';
import { authRouter } from './routes/auth.js';
import { eventsRouter } from './routes/events.js';
import { journalRouter } from './routes/journal.js';
import { photosRouter } from './routes/photos.js';
import { tripsRouter } from './routes/trips.js';

/** Builds the Express app. The server and the tests both use it. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cookieParser());

  const api = Router();
  api.get('/health', (_request, response) => {
    response.json({ status: 'ok' });
  });
  api.use(tripsRouter);
  api.use(express.json(), authRouter, eventsRouter, journalRouter, photosRouter);
  api.use(unknownEndpoint);

  app.use('/api', api);
  app.use(errorHandler);
  return app;
}
