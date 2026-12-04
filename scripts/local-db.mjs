// Optional, project-local PostgreSQL for development. Existing external databases
// continue to work with npm run dev; this helper never takes over another server.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const apiRequire = createRequire(new URL('../apps/api/package.json', import.meta.url));
const { parse } = apiRequire('dotenv');
const directory = fileURLToPath(new URL('../.local/postgres/', import.meta.url));
const dataDirectory = `${directory}data`;
const socketDirectory = `${directory}socket`;
const command = process.argv[2] ?? 'start';

async function main() {
  if (!['start', 'status', 'stop'].includes(command)) throw new Error('Use start, status, or stop.');
  const envFile = fileURLToPath(new URL('../apps/api/.env', import.meta.url));
  if (!existsSync(envFile)) throw new Error('Run npm run setup and configure apps/api/.env first.');
  const env = { ...parse(readFileSync(envFile)), ...process.env };
  const urls = ['DATABASE_URL', 'DATABASE_URL_TEST'].map((name) => {
    let url;
    try { url = new URL(env[name]); } catch { throw new Error(`Configure a valid ${name}.`); }
    if (!['postgresql:', 'postgres:'].includes(url.protocol)
      || !['127.0.0.1', 'localhost'].includes(url.hostname)) {
      throw new Error(`${name} must target localhost for this optional local helper.`);
    }
    return url;
  });
  const [development, test] = urls;
  const port = Number(development.port || 5432);
  const user = decodeURIComponent(development.username);
  const password = decodeURIComponent(development.password);
  const names = urls.map((url) => decodeURIComponent(url.pathname.slice(1)));
  if (!user || !password || names.some((name) => !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name))) {
    throw new Error('Set a database user, password, and simple database names in apps/api/.env.');
  }
  if (port !== Number(test.port || 5432) || development.username !== test.username
    || development.password !== test.password || names[0] === names[1]) {
    throw new Error('Use separate database names on the same local port with the same credentials.');
  }

  const pg = new EmbeddedPostgres({
    databaseDir: dataDirectory,
    port, user, password,
    persistent: true,
    authMethod: 'scram-sha-256',
    createPostgresUser: false,
    autoRehydrateSymlinks: true,
    postgresFlags: ['-h', '127.0.0.1', '-k', socketDirectory],
    onLog: () => {},
    onError: () => {},
  });

  if (command === 'stop') {
    if (!existsSync(`${dataDirectory}/postmaster.pid`)) {
      console.log('Project-local PostgreSQL is already stopped.');
      return;
    }
    const platform = process.platform === 'win32' ? 'windows' : process.platform;
    const { pg_ctl } = await import(`@embedded-postgres/${platform}-${process.arch}`);
    execFileSync(pg_ctl, ['-D', dataDirectory, 'stop', '-m', 'fast', '-w'], { stdio: 'pipe' });
    console.log('Project-local PostgreSQL stopped; data was retained.');
    return;
  }

  if (command === 'start') {
    const occupied = await new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: '127.0.0.1', port });
      socket.setTimeout(1500);
      socket.once('connect', () => { socket.destroy(); resolve(true); });
      socket.once('error', (error) => error.code === 'ECONNREFUSED' ? resolve(false) : reject(error));
      socket.once('timeout', () => { socket.destroy(); reject(new Error('Local port check timed out.')); });
    });
    if (occupied) throw new Error(`Port ${port} is occupied. Use db:local:status or your existing database server.`);
    mkdirSync(socketDirectory, { recursive: true });
    if (!existsSync(`${dataDirectory}/PG_VERSION`)) {
      console.log('Initialising project-local PostgreSQL 17…');
      await pg.initialise();
    } else if (readFileSync(`${dataDirectory}/PG_VERSION`, 'utf8').trim() !== '17') {
      throw new Error('The existing local cluster is not PostgreSQL 17. Its data was left unchanged.');
    }
    await pg.start();
    try {
      const client = pg.getPgClient('postgres', '127.0.0.1');
      try {
        await client.connect();
        for (const name of names) {
          const result = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
          if (result.rowCount === 0) await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
        }
      } finally { await client.end(); }
    } catch (error) {
      await pg.stop();
      throw error;
    }
  }

  for (const name of names) {
    const client = pg.getPgClient(name, '127.0.0.1');
    try {
      await client.connect();
      await client.query('SELECT 1');
      console.log(`Database ${name}: connected`);
    } finally { await client.end(); }
  }
  if (command === 'start') console.log(`PostgreSQL ready on 127.0.0.1:${port}. Keep this terminal open; Ctrl+C stops it without deleting data.`);
}

main().catch((error) => {
  // PostgreSQL diagnostics do not need credentials or complete connection URLs.
  console.error(`Local database: ${error.code ?? error.message ?? 'startup failed'}`);
  process.exitCode = 1;
});
