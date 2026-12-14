import { app, BrowserWindow, dialog, shell, Menu } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawn, ChildProcess } from 'node:child_process';
import http from 'node:http';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import net from 'node:net';
import { dataFolders, resolveDataRoot } from './desktopPaths';

type ManagedPostgres = { initialise(): Promise<void>; start(): Promise<void>; stop(): Promise<void>; createDatabase(name: string): Promise<void>; getPgClient(): { connect(): Promise<void>; query(sql: string): Promise<{ rows: Array<{ datname: string }> }>; end(): Promise<void> } };
const PRODUCT = 'Tickin';
const DEFAULT_API_PORT = 43827;
const DEFAULT_DB_PORT = 43828;
let apiPort = DEFAULT_API_PORT;
let dbPort = DEFAULT_DB_PORT;
let windowRef: BrowserWindow | undefined;
let splashRef: BrowserWindow | undefined;
let welcomeRef: BrowserWindow | undefined;
let apiProcess: ChildProcess | undefined;
let postgres: ManagedPostgres | undefined;
let quitting = false;

function dataRoot() {
  return resolveDataRoot(process.platform, app.getPath('appData'), app.getPath('home'), process.env);
}

function promptInitialAdmin(options: { reset?: boolean; defaultUsername?: string } = {}): Promise<{ username: string; password: string } | null> {
  const isReset = Boolean(options.reset);
  const initialUsername = (options.defaultUsername || 'hradmin').trim() || 'hradmin';
  return new Promise((resolve) => {
    const token = crypto.randomBytes(24).toString('hex');
    let settled = false;
    let setupWin: BrowserWindow | undefined;
    const finish = (result: { username: string; password: string } | null) => {
      if (settled) return;
      settled = true;
      server.close();
      if (setupWin && !setupWin.isDestroyed()) setupWin.close();
      resolve(result);
    };

    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${isReset ? 'Tickin Reset Admin' : 'Tickin Setup'}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font:14px/1.45 "Segoe UI",Arial,sans-serif;background:#f5f6fa;color:#20213b;display:grid;place-items:center;min-height:100vh;padding:24px}
  .card{width:100%;max-width:400px;background:#fff;border:1px solid #e2e4ee;border-radius:12px;padding:24px;box-shadow:0 8px 24px rgba(32,33,59,.08)}
  h1{margin:0 0 6px;font-size:20px;color:#28245f}
  p{margin:0 0 18px;color:#555770;font-size:13px}
  label{display:block;font-weight:600;font-size:13px;margin:12px 0 5px}
  input{width:100%;padding:9px 11px;border:1px solid #cfd3e3;border-radius:8px;font:inherit;outline:none}
  input:focus{border-color:#28245f}
  .hint{font-size:12px;color:#6b6e87;margin-top:4px}
  .err{margin-top:12px;padding:8px 10px;border-radius:8px;background:#fdecec;color:#9f1d1d;font-size:13px;display:none}
  button{margin-top:18px;width:100%;padding:10px 14px;border:0;border-radius:8px;background:#28245f;color:#fff;font:600 14px/1.2 "Segoe UI",Arial,sans-serif;cursor:pointer}
  button:disabled{opacity:.65;cursor:not-allowed}
</style>
</head>
<body>
  <form class="card" id="f">
    <h1>${isReset ? 'Reset Administrator Password' : 'Welcome to Tickin'}</h1>
    <p>${isReset ? 'Enter the administrator username and a new password for this installation.' : 'Create the initial administrator account for this installation.'}</p>
    <label for="u">Username</label>
    <input id="u" name="username" value="${initialUsername.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))}" autocomplete="username" required minlength="3" maxlength="64">
    <label for="p">Password</label>
    <input id="p" name="password" type="password" autocomplete="new-password" required minlength="12">
    <div class="hint">Minimum 12 characters.</div>
    <label for="c">Confirm password</label>
    <input id="c" name="confirmPassword" type="password" autocomplete="new-password" required minlength="12">
    <div class="err" id="err"></div>
    <button type="submit" id="btn">${isReset ? 'Reset Password &amp; Start' : 'Create Admin &amp; Start'}</button>
  </form>
  <script>
    const f=document.getElementById('f'),err=document.getElementById('err'),btn=document.getElementById('btn');
    f.addEventListener('submit',async(e)=>{
      e.preventDefault();err.style.display='none';
      const username=document.getElementById('u').value.trim();
      const password=document.getElementById('p').value;
      const confirmPassword=document.getElementById('c').value;
      if(username.length<3||/\\s/.test(username)){err.textContent='Username must be 3-64 characters with no spaces.';err.style.display='block';return;}
      if(password.length<12){err.textContent='Password must be at least 12 characters.';err.style.display='block';return;}
      if(password!==confirmPassword){err.textContent='Passwords do not match.';err.style.display='block';return;}
      btn.disabled=true;btn.textContent='Starting Tickin…';
      try{
        const res=await fetch('/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:${JSON.stringify(token)},username,password,confirmPassword})});
        const data=await res.json().catch(()=>({}));
        if(!res.ok)throw new Error(data.error||'Setup failed.');
      }catch(ex){
        err.textContent=ex.message||'Setup failed.';err.style.display='block';
        btn.disabled=false;btn.textContent='Create Admin & Start';
      }
    });
  </script>
</body>
</html>`;

    const server = http.createServer((req, res) => {
      if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(html);
        return;
      }
      if (req.method === 'POST' && req.url === '/setup') {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk.toString();
          if (body.length > 16_384) req.destroy();
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body || '{}') as { token?: string; username?: string; password?: string; confirmPassword?: string };
            if (parsed.token !== token) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Invalid setup session.' })); return; }
            const username = (parsed.username || '').trim();
            const password = parsed.password || '';
            if (username.length < 3 || username.length > 64 || /\s/.test(username)) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Username must be 3-64 characters with no spaces.' }));
              return;
            }
            if (password.length < 12) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Password must be at least 12 characters.' }));
              return;
            }
            if (password !== parsed.confirmPassword) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Passwords do not match.' }));
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
            finish({ username, password });
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Invalid request.' }));
          }
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') { finish(null); return; }
      setupWin = new BrowserWindow({
        width: 460, height: 500, resizable: false, center: true, title: 'Tickin Setup',
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false },
      });
      setupWin.on('closed', () => finish(null));
      void setupWin.loadURL(`http://127.0.0.1:${addr.port}/`);
    });
  });
}

async function prepareData(resetAdminRequested: boolean) {
  const root = dataRoot();
  for (const folder of dataFolders) {
    fs.mkdirSync(path.join(root, folder), { recursive: true });
  }
  const configPath = path.join(root, 'config', 'desktop.json');
  let config: { jwtSecret?: string; adminUsername?: string; adminPassword?: string; dbPassword?: string; credentialsShown?: boolean; apiPort?: number; dbPort?: number } = {};
  if (fs.existsSync(configPath)) config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const firstRun = !config.adminPassword;
  let resetPassword = false;
  if (!config.jwtSecret) config.jwtSecret = crypto.randomBytes(48).toString('hex');
  if (firstRun || resetAdminRequested) {
    const envPassword = process.env.SEED_ADMIN_PASSWORD;
    if (envPassword && envPassword.length >= 12) {
      config.adminUsername = (process.env.SEED_ADMIN_USERNAME || config.adminUsername || 'hradmin').trim();
      config.adminPassword = envPassword;
      resetPassword = resetAdminRequested;
    } else {
      splashRef?.close();
      splashRef = undefined;
      const chosen = await promptInitialAdmin({ reset: resetAdminRequested && !firstRun, defaultUsername: config.adminUsername });
      if (!chosen) return null;
      createSplash();
      config.adminUsername = chosen.username;
      config.adminPassword = chosen.password;
      config.credentialsShown = true;
      resetPassword = resetAdminRequested;
    }
  }
  if (!config.adminUsername) config.adminUsername = 'hradmin';
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), { mode: 0o600 });
  return { root, config, firstRun, resetPassword };
}

async function findFreePort(host: string, preferred: number) {
  for (let port = preferred; port < preferred + 100; port++) {
    const available = await new Promise<boolean>((resolve) => {
      const probe = net.createServer();
      probe.once('error', () => resolve(false));
      probe.listen(port, host, () => probe.close(() => resolve(true)));
    });
    if (available) return port;
  }
  throw new Error(`No free application port was found near ${preferred}. Close the program using that port and retry.`);
}

function runNodeScript(script: string, args: string[], cwd: string, env: NodeJS.ProcessEnv) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd, env: { ...env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stderr = '';
    child.stderr?.on('data', (chunk) => { stderr += chunk.toString(); });
    child.once('error', reject);
    child.once('exit', (code) => code === 0 ? resolve() : reject(new Error(stderr || `Startup task exited with ${code}`)));
  });
}

async function startRuntime() {
  const resetAdminRequested = process.argv.includes('--reset-admin');
  const prepared = await prepareData(resetAdminRequested);
  if (!prepared) return false;
  const { root, config, firstRun, resetPassword } = prepared;
  apiPort = await findFreePort('0.0.0.0', config.apiPort || DEFAULT_API_PORT);
  dbPort = await findFreePort('127.0.0.1', config.dbPort || DEFAULT_DB_PORT);
  config.apiPort = apiPort;
  config.dbPort = dbPort;
  const packaged = app.isPackaged;
  const apiRoot = packaged ? path.join(process.resourcesPath, 'api') : path.resolve(__dirname, '../../api');
  const apiDist = path.join(apiRoot, 'dist');
  const apiEnv: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: packaged ? 'production' : 'development',
    HOST: '0.0.0.0', PORT: String(apiPort),
    JWT_SECRET: config.jwtSecret,
    DATABASE_URL: `postgresql://tickin:${encodeURIComponent(config.dbPassword || (config.dbPassword = crypto.randomBytes(32).toString('hex')))}@127.0.0.1:${dbPort}/tickin?schema=public`,
    SEED_ADMIN_USERNAME: config.adminUsername,
    SEED_ADMIN_PASSWORD: config.adminPassword,
    ...(resetPassword ? { SEED_RESET_PASSWORD: 'true' } : {}),
    TICKIN_DATA_DIR: root,
    BACKUP_DIR: path.join(root, 'backups'),
    WEB_DIST_DIR: packaged ? path.join(process.resourcesPath, 'web') : path.resolve(__dirname, '../dist'),
    SIMULATOR_ENABLED: 'false', VITE_SIMULATOR_ENABLED: 'false',
  };
  fs.writeFileSync(path.join(root, 'config', 'desktop.json'), JSON.stringify(config, null, 2), { mode: 0o600 });

  const requireFromApi = createRequire(path.join(apiRoot, 'package.json'));
  const embeddedModule = await import(pathToFileURL(requireFromApi.resolve('embedded-postgres')).href);
  const EmbeddedPostgres = embeddedModule.default;
  postgres = new EmbeddedPostgres({
    databaseDir: path.join(root, 'db'), user: 'tickin', password: config.dbPassword,
    port: dbPort, persistent: true, autoRehydrateSymlinks: true,
    postgresFlags: ['-h', '127.0.0.1'],
    onLog: (line: string) => fs.appendFileSync(path.join(root, 'logs', 'postgres.log'), `${new Date().toISOString()} ${line}\n`),
    onError: (error: unknown) => fs.appendFileSync(path.join(root, 'logs', 'postgres.log'), `${new Date().toISOString()} ${String(error)}\n`),
  });
  const pgVersion = path.join(root, 'db', 'PG_VERSION');
  if (!fs.existsSync(pgVersion)) await postgres.initialise();
  await postgres.start();
  const pgClient = postgres.getPgClient();
  await pgClient.connect();
  const databases = await pgClient.query("SELECT datname FROM pg_database WHERE datname = 'tickin'");
  await pgClient.end();
  if (!databases.rows.length) await postgres.createDatabase('tickin');

  const prismaCli = path.join(apiRoot, 'node_modules', 'prisma', 'build', 'index.js');
  const schemaPath = path.join(apiRoot, 'prisma', 'schema.prisma');
  await runNodeScript(prismaCli, ['db', 'push', '--schema', schemaPath, '--skip-generate'], apiRoot, apiEnv);
  await runNodeScript(path.join(apiDist, 'desktop-seed.js'), [], apiRoot, apiEnv);
  apiProcess = spawn(process.execPath, [path.join(apiDist, 'index.js')], {
    cwd: apiRoot, env: { ...apiEnv, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const apiLog = path.join(root, 'logs', 'api.log');
  const appendLog = (chunk: Buffer) => {
    try {
      if (fs.existsSync(apiLog) && fs.statSync(apiLog).size > 5 * 1024 * 1024) fs.renameSync(apiLog, `${apiLog}.1`);
      fs.appendFileSync(apiLog, chunk);
    } catch { /* logging must not terminate the service */ }
  };
  apiProcess.stdout?.on('data', appendLog);
  apiProcess.stderr?.on('data', appendLog);
  apiProcess.on('exit', (code) => {
    if (quitting || code === 0) return;
    dialog.showMessageBox({ type: 'error', title: PRODUCT, message: 'Tickin stopped unexpectedly. Restart the app to reconnect.' });
  });
  if (firstRun && !config.credentialsShown) {
    config.credentialsShown = true;
    fs.writeFileSync(path.join(root, 'config', 'desktop.json'), JSON.stringify(config, null, 2), { mode: 0o600 });
    const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
    welcomeRef = new BrowserWindow({ width: 460, height: 380, minWidth: 420, minHeight: 340, resizable: false, title: 'Tickin first launch', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false } });
    const welcomeHtml = `<html><meta charset="utf-8"><body style="font:16px Segoe UI,Arial;padding:28px;color:#20213b"><h1>Welcome to Tickin</h1><p>Your first administrator account is ready. Save these credentials, then sign in and change the password.</p><p><b>Username</b><br>${escape(config.adminUsername!)}</p><p><b>Temporary password</b><br><code style="user-select:all;word-break:break-all">${escape(config.adminPassword!)}</code></p><p>You can find the local data folder under your user profile.</p></body></html>`;
    void welcomeRef.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(welcomeHtml)}`);
    welcomeRef.on('closed', () => { welcomeRef = undefined; });
  }
  return true;
}

async function waitForApi() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try { if ((await fetch(`http://127.0.0.1:${apiPort}/health`)).ok) return; } catch { /* startup pending */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Tickin took too long to start. Check the logs folder and try again.');
}

function createWindow() {
  windowRef = new BrowserWindow({
    width: 1366, height: 850, minWidth: 960, minHeight: 640, show: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true, devTools: !app.isPackaged },
  });
  const isAllowedAppUrl = (value: string) => {
    try {
      const target = new URL(value);
      return target.protocol === 'http:' && target.port === String(apiPort) &&
        (target.hostname === '127.0.0.1' || target.hostname === 'localhost' ||
         /^10\./.test(target.hostname) || /^192\.168\./.test(target.hostname) ||
         /^172\.(1[6-9]|2\d|3[01])\./.test(target.hostname) || target.hostname.endsWith('.local'));
    } catch { return false; }
  };
  windowRef.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedAppUrl(url)) return { action: 'allow' };
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  windowRef.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedAppUrl(url)) event.preventDefault();
  });
  void windowRef.loadURL(`http://127.0.0.1:${apiPort}/`).then(() => windowRef?.show());
  windowRef.on('closed', () => { windowRef = undefined; });
}

function createSplash() {
  splashRef = new BrowserWindow({ width: 420, height: 220, frame: false, resizable: false, center: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  splashRef.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<html><body style="margin:0;background:#28245f;color:white;font:16px Segoe UI,Arial;display:grid;place-items:center;height:100vh"><div style="text-align:center"><div style="font-size:30px;font-weight:700">Tickin</div><p>Starting your workspace…</p></div></body></html>'));
}

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) {
  if (process.argv.includes('--reset-admin')) {
    void app.whenReady().then(async () => {
      await dialog.showMessageBox({ type: 'info', title: PRODUCT, message: 'Close Tickin before running --reset-admin.' });
      app.quit();
    });
  } else {
    app.quit();
  }
}
else {
  app.on('second-instance', () => { if (windowRef) { if (windowRef.isMinimized()) windowRef.restore(); windowRef.focus(); } });
  app.whenReady().then(async () => {
    app.setName(PRODUCT);
    if (app.isPackaged) Menu.setApplicationMenu(null);
    process.on('uncaughtException', () => { void dialog.showMessageBox({ type: 'error', title: PRODUCT, message: 'Tickin encountered a problem. Restart the application and contact support if this keeps happening.' }); });
    process.on('unhandledRejection', () => { void dialog.showMessageBox({ type: 'error', title: PRODUCT, message: 'Tickin encountered a problem. Restart the application and contact support if this keeps happening.' }); });
    createSplash();
    try { const started = await startRuntime(); if (!started) { app.quit(); return; } await waitForApi(); createWindow(); splashRef?.close(); splashRef = undefined; }
    catch (error) {
      try { fs.appendFileSync(path.join(dataRoot(), 'logs', 'desktop.log'), `${new Date().toISOString()} ${error instanceof Error ? error.stack : String(error)}\n`); } catch {}
      await dialog.showMessageBox({ type: 'error', title: PRODUCT, message: 'Tickin could not start.', detail: error instanceof Error ? error.message : String(error) }); app.quit();
    }
  });
  app.on('before-quit', (event) => {
    if (quitting) return;
    event.preventDefault(); quitting = true;
    void (async () => {
      try {
        if (apiProcess && apiProcess.exitCode === null) {
          const exited = new Promise<void>((resolve) => apiProcess?.once('exit', () => resolve()));
          apiProcess.kill('SIGTERM');
          await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 4000))]);
          if (apiProcess.exitCode === null) apiProcess.kill();
        }
        await postgres?.stop();
      } catch { /* shutdown should still close the app */ }
      app.exit(0);
    })();
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0 && apiProcess) createWindow(); });
}
