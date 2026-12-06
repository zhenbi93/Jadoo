import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app.js';
import { env } from './env.js';

const app = createApp();

// In production, also serve the built web app (`npm run build` creates apps/web/dist),
// so the pages and /api share one origin and the session cookie just works.
// This path is the same from src/ (tsx) and dist/ (compiled).
const webDist = fileURLToPath(new URL('../../web/dist/', import.meta.url));
if (existsSync(`${webDist}index.html`)) {
  // File names under assets/ contain a content hash, so browsers may cache them for good.
  app.use('/assets', express.static(`${webDist}assets`, { immutable: true, maxAge: '1y' }));
  app.use(express.static(webDist, { index: false }));
  // Every other page URL is a client-side route: send index.html and let React Router render it.
  app.get('/{*path}', (_request, response) => {
    response.set('Cache-Control', 'no-cache').sendFile(`${webDist}index.html`);
  });
}

app.listen(env.PORT, env.HOST, () => {
  console.log(`Jadoo API listening at http://${env.HOST}:${env.PORT}`);
});
