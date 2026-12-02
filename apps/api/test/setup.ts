// Points the API at the test database and applies migrations. Import it before anything from src/.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const apiDirectory = fileURLToPath(new URL('..', import.meta.url));
dotenv.config({ path: `${apiDirectory}.env`, quiet: true });

const testDatabaseUrl = process.env.DATABASE_URL_TEST;
if (!testDatabaseUrl) {
  throw new Error('Set DATABASE_URL_TEST in apps/api/.env to run the integration tests.');
}
if (testDatabaseUrl === process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL_TEST must be a different database from DATABASE_URL.');
}
process.env.DATABASE_URL = testDatabaseUrl;

execFileSync('npx', ['prisma', 'migrate', 'deploy'], { cwd: apiDirectory, env: process.env, stdio: 'ignore' });
