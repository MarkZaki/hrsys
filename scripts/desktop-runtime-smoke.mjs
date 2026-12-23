import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '..');
const apiRoot = path.join(root, 'apps', 'api');
const require = createRequire(import.meta.url);
const data = path.join(root, '.dev', 'desktop-runtime-smoke');
const apiPort = 43927;
const dbPort = 43928;
fs.mkdirSync(data, { recursive: true });
const embedded = await import(pathToFileURL(require.resolve(path.join(apiRoot, 'node_modules', 'embedded-postgres', 'dist', 'index.js'))));
const dbPassword = 'desktop-smoke-db-password-only';
const adminPassword = 'desktop-smoke-admin-password';
const postgres = new embedded.default({ databaseDir: path.join(data, 'db'), user: 'tickin', password: dbPassword, port: dbPort, persistent: true, autoRehydrateSymlinks: true, postgresFlags: ['-h', '127.0.0.1'], onLog: () => {}, onError: console.error });
const cliKey = 'desktop-runtime-smoke-cli-key';
const env = { ...process.env, HOST: '127.0.0.1', PORT: String(apiPort), JWT_SECRET: 'desktop-runtime-smoke-secret-at-least-32-chars', TICKIN_LOCAL_CLI_KEY: cliKey, DATABASE_URL: `postgresql://tickin:${dbPassword}@127.0.0.1:${dbPort}/tickin?schema=public`, SEED_ADMIN_USERNAME: 'smokeadmin', SEED_ADMIN_PASSWORD: adminPassword, WEB_DIST_DIR: path.join(root, 'apps', 'desktop', 'dist'), MULTI_BRANCH_ENABLED: 'false', SIMULATOR_ENABLED: 'false' };
fs.mkdirSync(path.join(data, 'config'), { recursive: true });
fs.writeFileSync(path.join(data, 'config', 'desktop.json'), JSON.stringify({ jwtSecret: env.JWT_SECRET, cliKey, adminUsername: env.SEED_ADMIN_USERNAME, adminPassword, dbPassword, credentialsShown: true, apiPort, dbPort }, null, 2));
let api;
try {
  if (!fs.existsSync(path.join(data, 'db', 'PG_VERSION'))) await postgres.initialise();
  await postgres.start();
  const client = postgres.getPgClient(); await client.connect();
  const found = await client.query("SELECT datname FROM pg_database WHERE datname='tickin'"); await client.end();
  if (!found.rows.length) await postgres.createDatabase('tickin');
  const run = (script, args, cwd = apiRoot, runEnv = env) => new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [script, ...args], { cwd, env: runEnv, stdio: 'inherit', windowsHide: true });
    p.once('error', reject); p.once('exit', (code) => code === 0 ? resolve() : reject(new Error(`${script} exited ${code}`)));
  });
  await run(path.join(apiRoot, 'node_modules', 'prisma', 'build', 'index.js'), ['db', 'push', '--schema', path.join(apiRoot, 'prisma', 'schema.prisma',), '--skip-generate']);
  await run(path.join(apiRoot, 'dist', 'desktop-seed.js'), []);
  api = spawn(process.execPath, [path.join(apiRoot, 'dist', 'index.js')], { cwd: apiRoot, env, stdio: 'inherit', windowsHide: true });
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try { const res = await fetch(`http://127.0.0.1:${apiPort}/health`); if (res.ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  const health = await fetch(`http://127.0.0.1:${apiPort}/health`);
  if (!health.ok) throw new Error(`API health failed: ${health.status}`);
  const page = await fetch(`http://127.0.0.1:${apiPort}/`);
  if (!page.ok || !(await page.text()).includes('Tickin')) throw new Error('Packaged UI route did not serve the application');
  const login = async (password) => fetch(`http://127.0.0.1:${apiPort}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'smokeadmin', password }) });
  const call = (url, method, body, token) => fetch(`http://127.0.0.1:${apiPort}${url}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(url.startsWith('/internal/') ? { 'x-tickin-cli-key': cliKey } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const initialLogin = await login(adminPassword);
  if (!initialLogin.ok) throw new Error(`Seed administrator login failed: ${initialLogin.status}`);
  const initialToken = (await initialLogin.json()).token;
  const reset = await call('/internal/cli/reset-password', 'POST', { username: 'smokeadmin', password: 'temporary-smoke-password', generated: true, osUser: 'smoke-test' });
  if (!reset.ok) throw new Error(`Local CLI reset route failed: ${reset.status}`);
  const forcedLogin = await login('temporary-smoke-password');
  if (!forcedLogin.ok) throw new Error('Temporary password could not sign in.');
  const forcedToken = (await forcedLogin.json()).token;
  if ((await call('/employees', 'GET', undefined, forcedToken)).status !== 403) throw new Error('Forced-password session accessed a protected API route.');
  if (!(await call('/auth/me', 'GET', undefined, forcedToken)).ok) throw new Error('Forced-password session could not read its account state.');
  if (!(await call('/auth/change-password', 'POST', { currentPassword: 'temporary-smoke-password', newPassword: 'smoke-new-password-2026' }, forcedToken)).ok) throw new Error('Forced password change failed.');
  if ((await call('/employees', 'GET', undefined, initialToken)).status !== 401) throw new Error('Password change did not invalidate the prior session.');
  if (!(await login('smoke-new-password-2026')).ok) throw new Error('New password could not sign in.');
  console.log('Password recovery smoke passed: local reset, forced change, protected-route gate and session invalidation.');
  const denied = await fetch(`http://127.0.0.1:${apiPort}/employees`);
  if (denied.status !== 401) throw new Error(`Unauthenticated API request should be rejected, received ${denied.status}`);
  const desktop = path.join(root, 'apps', 'desktop');
  await run(path.join(desktop, 'node_modules', 'vitest', 'vitest.mjs'), ['run'], desktop, { ...env, API_BASE: `http://127.0.0.1:${apiPort}` });
  console.log('Embedded PostgreSQL + schema + seed + API + static UI smoke passed.');
} finally {
  if (api && api.exitCode === null) { api.kill(); await new Promise((r) => api.once('exit', r)); }
  await postgres.stop();
}
