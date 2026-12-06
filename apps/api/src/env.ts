import 'dotenv/config';
import { z } from 'zod';

export const env = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  /** Network address to listen on. Use 0.0.0.0 on a hosting service so it can reach the server. */
  HOST: z.string().min(1).default('127.0.0.1'),
  DATABASE_URL: z.string().min(1, 'Set DATABASE_URL in apps/api/.env.'),
  /** Set to "true" in production so the session cookie is only sent over HTTPS. */
  COOKIE_SECURE: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  GOOGLE_MAPS_SERVER_KEY: z.string().optional(),
}).parse(process.env);
