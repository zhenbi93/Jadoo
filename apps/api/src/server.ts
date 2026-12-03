import { createApp } from './app.js';
import { env } from './env.js';

createApp().listen(env.PORT, '127.0.0.1', () => {
  console.log(`Jadoo API listening at http://127.0.0.1:${env.PORT}`);
});
