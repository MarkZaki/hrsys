import { app, BrowserWindow, dialog, shell, Menu } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawn, spawnSync, ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import net from 'node:net';
import { dataFolders, packagedApiHost, resolveDataRoot } from './desktopPaths';
import { CliCommand, parseCli } from './desktopCli';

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
let apiSpawnError: Error | undefined;
let postgres: ManagedPostgres | undefined;
let quitting = false;
let cliMode = false;
const startupCli = parseCli(process.argv);
if (startupCli?.dataDir) process.env.TICKIN_DATA_DIR = startupCli.dataDir;
// Electron creates its single-instance lock and Chromium profile under userData.
// Point it at the same platform data root as PostgreSQL and config, before the
// lock is acquired, so packaged startup and --data-dir recovery use one location.
app.setPath('userData', resolveDataRoot(process.platform, app.getPath('appData'), app.getPath('home'), process.env));

function startupDiagnostic(message: string, error?: unknown) {
  try {
    const root = dataRoot();
    fs.mkdirSync(path.join(root, 'logs'), { recursive: true });
    const detail = error instanceof Error ? error.stack || error.message : error === undefined ? '' : String(error);
    fs.appendFileSync(path.join(root, 'logs', 'desktop.log'), `${new Date().toISOString()} [startup] ${message}${detail ? `\n${detail}` : ''}\n`);
  } catch { /* diagnostics must not block startup */ }
}

function dataRoot() {
  return resolveDataRoot(process.platform, app.getPath('appData'), app.getPath('home'), process.env);
}

function prepareData() {
  const root = dataRoot();
  for (const folder of dataFolders) {
    fs.mkdirSync(path.join(root, folder), { recursive: true });
  }
  const configPath = path.join(root, 'config', 'desktop.json');
  let config: { jwtSecret?: string; cliKey?: string; adminUsername?: string; adminPassword?: string; dbPassword?: string; credentialsShown?: boolean; apiPort?: number; dbPort?: number } = {};
  if (fs.existsSync(configPath)) config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const firstRun = !config.adminPassword;
  if (!config.jwtSecret) config.jwtSecret = crypto.randomBytes(48).toString('hex');
  if (!config.cliKey) config.cliKey = crypto.randomBytes(48).toString('hex');
  if (!config.adminUsername) config.adminUsername = 'hradmin';
  if (!config.adminPassword) config.adminPassword = crypto.randomBytes(18).toString('base64url');
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), { mode: 0o600 });
  return { root, config, firstRun };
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
  startupDiagnostic('Preparing user data directory and configuration.');
  const { root, config, firstRun } = prepareData();
  apiPort = await findFreePort(packagedApiHost, config.apiPort || DEFAULT_API_PORT);
  dbPort = await findFreePort(packagedApiHost, config.dbPort || DEFAULT_DB_PORT);
  startupDiagnostic(`Selected API port ${apiPort} and database port ${dbPort}.`);
  config.apiPort = apiPort;
  config.dbPort = dbPort;
  const packaged = app.isPackaged;
  const apiRoot = packaged ? path.join(process.resourcesPath, 'api') : path.resolve(__dirname, '../../api');
  const apiDist = path.join(apiRoot, 'dist');
  const apiEnv: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: packaged ? 'production' : 'development',
    HOST: packagedApiHost, PORT: String(apiPort),
    JWT_SECRET: config.jwtSecret,
    TICKIN_LOCAL_CLI_KEY: config.cliKey,
    DATABASE_URL: `postgresql://tickin:${encodeURIComponent(config.dbPassword || (config.dbPassword = crypto.randomBytes(32).toString('hex')))}@127.0.0.1:${dbPort}/tickin?schema=public`,
    SEED_ADMIN_USERNAME: config.adminUsername,
    SEED_ADMIN_PASSWORD: config.adminPassword,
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
  if (!fs.existsSync(pgVersion)) {
    startupDiagnostic('Initializing embedded PostgreSQL data directory.');
    await postgres.initialise();
  }
  startupDiagnostic('Starting embedded PostgreSQL.');
  await postgres.start();
  const pgClient = postgres.getPgClient();
  await pgClient.connect();
  const databases = await pgClient.query("SELECT datname FROM pg_database WHERE datname = 'tickin'");
  await pgClient.end();
  if (!databases.rows.length) await postgres.createDatabase('tickin');

  const prismaCli = path.join(apiRoot, 'node_modules', 'prisma', 'build', 'index.js');
  const schemaPath = path.join(apiRoot, 'prisma', 'schema.prisma');
  startupDiagnostic('Applying Prisma schema and first administrator seed.');
  await runNodeScript(prismaCli, ['db', 'push', '--schema', schemaPath, '--skip-generate'], apiRoot, apiEnv);
  await runNodeScript(path.join(apiDist, 'desktop-seed.js'), [], apiRoot, apiEnv);
  startupDiagnostic('Starting API process.');
  apiProcess = spawn(process.execPath, [path.join(apiDist, 'index.js')], {
    cwd: apiRoot, env: { ...apiEnv, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  apiProcess.once('error', (error) => { apiSpawnError = error; startupDiagnostic('Could not launch the local API process.', error); });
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
    startupDiagnostic(`API process exited unexpectedly with code ${code}.`);
    startupDiagnostic('Native error dialog requested because the API stopped unexpectedly.');
    dialog.showMessageBox({ type: 'error', title: PRODUCT, message: 'Tickin stopped unexpectedly. Restart the app to reconnect.' });
  });
  if (firstRun && !config.credentialsShown && !cliMode) {
    config.credentialsShown = true;
    fs.writeFileSync(path.join(root, 'config', 'desktop.json'), JSON.stringify(config, null, 2), { mode: 0o600 });
    const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
    welcomeRef = new BrowserWindow({ width: 460, height: 380, minWidth: 420, minHeight: 340, resizable: false, title: 'Tickin first launch', webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: false } });
    const welcomeHtml = `<html><meta charset="utf-8"><body style="font:16px Segoe UI,Arial;padding:28px;color:#20213b"><h1>Welcome to Tickin</h1><p>Your first administrator account is ready. Save these credentials, then sign in and change the password.</p><p><b>Username</b><br>${escape(config.adminUsername!)}</p><p><b>Temporary password</b><br><code style="user-select:all;word-break:break-all">${escape(config.adminPassword!)}</code></p><p>You can find the local data folder under your user profile.</p></body></html>`;
    void welcomeRef.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(welcomeHtml)}`);
    welcomeRef.on('closed', () => { welcomeRef = undefined; });
  }
}

async function waitForApi() {
  startupDiagnostic('Waiting for API health endpoint.');
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (apiSpawnError) throw new Error(`Could not launch the local API process: ${apiSpawnError.message}`);
    if (apiProcess && apiProcess.exitCode !== null) {
      const logPath = path.join(dataRoot(), 'logs', 'api.log');
      let tail = '';
      try { tail = fs.readFileSync(logPath, 'utf8').slice(-6000); } catch { /* API may fail before logging */ }
      throw new Error(`The local API exited during startup. Review ${logPath}.${tail ? `\n${tail}` : ''}`);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${apiPort}/health`);
      if (response.ok) {
        startupDiagnostic('API health endpoint is ready.');
        return;
      }
    } catch { /* startup pending */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  startupDiagnostic('API health endpoint timed out after 60 seconds.');
  throw new Error(`Tickin could not finish starting the API after 60 seconds. Review ${path.join(dataRoot(), 'logs', 'desktop.log')} and api.log.`);
}

function cliLog(message: string) {
  try { const dir = path.join(dataRoot(), 'logs'); fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, 'password-reset.log'), `${new Date().toISOString()} ${message}\n`); } catch { /* best-effort recovery log */ }
}

function cliMessage(message: string, logMessage = message) {
  cliLog(logMessage);
  try { process.stdout.write(`${message}\n`); } catch { /* packaged GUI subsystem may have no console */ }
  if (!process.stdout?.isTTY) return dialog.showMessageBox({ type: message.startsWith('ERROR:') ? 'error' : 'info', title: PRODUCT, message });
}

function promptHidden(label: string): string | null {
  if (process.platform === 'win32') {
    const script = `$s = Read-Host '${label.replaceAll("'", "''")}' -AsSecureString; $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }`;
    const result = spawnSync('powershell.exe', ['-NoProfile', '-Command', script], { encoding: 'utf8', windowsHide: false, stdio: ['inherit', 'pipe', 'inherit'] });
    return result.status === 0 ? result.stdout.trimEnd() : null;
  }
  if (process.stdin.isTTY) {
    const result = spawnSync('sh', ['-c', `stty -echo; printf '${label}: '; IFS= read -r value; stty echo; printf '%s' "$value"`], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] });
    return result.status === 0 ? result.stdout : null;
  }
  return null;
}

function promptInput(label: string, defaultValue: string): string {
  if (process.platform === 'win32') {
    const script = `$value = Read-Host '${`${label} [${defaultValue}]`.replaceAll("'", "''")}'; if ([string]::IsNullOrWhiteSpace($value)) { '${defaultValue.replaceAll("'", "''")}' } else { $value }`;
    const result = spawnSync('powershell.exe', ['-NoProfile', '-Command', script], { encoding: 'utf8', windowsHide: false, stdio: ['inherit', 'pipe', 'inherit'] });
    return result.status === 0 ? result.stdout.trim() : defaultValue;
  }
  if (!process.stdin.isTTY) return defaultValue;
  const result = spawnSync('sh', ['-c', `printf '%s' '${`${label} [${defaultValue}]: `.replaceAll("'", "'\\''")}' ; IFS= read -r value; printf '%s' "$value"`], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] });
  return result.status === 0 && result.stdout.trim() ? result.stdout.trim() : defaultValue;
}

async function runCli(command: CliCommand, canStartRuntime: boolean) {
  if (command.action === 'help') return cliMessage('Tickin password recovery\nTickin.exe --reset-password [--user <name> --password <pwd> | --generate] [--data-dir <path>]\nTickin.exe --list-users [--data-dir <path>]\nTickin.exe --version\nUse --password only in a private shell; command history can retain it.');
  if (command.action === 'version') {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf8'));
    return cliMessage(`${PRODUCT} ${pkg.version}`);
  }
  const root = dataRoot(); const configPath = path.join(root, 'config', 'desktop.json');
  if (canStartRuntime) { await startRuntime(); await waitForApi(); }
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiPort: number; cliKey: string };
  const call = async (body: object) => {
    const response = await fetch(`http://127.0.0.1:${config.apiPort}/internal/cli/reset-password`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tickin-cli-key': config.cliKey }, body: JSON.stringify({ ...body, osUser: process.env.USERNAME || process.env.USER || 'unknown' }) });
    const payload = await response.json() as any;
    if (!response.ok) throw new Error(payload.code || `Recovery request failed (${response.status}).`);
    return payload;
  };
  if (command.action === 'list') {
    const users = await call({ action: 'list-users' });
    return cliMessage(users.map((user: any) => `${user.username}\t${user.role}\t${user.active ? 'active' : 'inactive'}`).join('\n') || 'No users found.');
  }
  let username = command.user;
  if (!username) {
    const defaultAdmin = (await call({ action: 'default-admin' })).username;
    username = (process.platform === 'win32' || process.stdin.isTTY) ? promptInput('Account username', defaultAdmin) : defaultAdmin;
  }
  let password = command.password;
  const generated = Boolean(command.generate);
  if (generated) password = crypto.randomBytes(24).toString('base64url');
  if (!password && !generated) {
    password = promptHidden('New password');
    const confirm = promptHidden('Confirm new password');
    if (!password || password !== confirm) throw new Error('Passwords did not match or no interactive terminal is available. Use --generate or --user/--password.');
  }
  const result = await call({ username, password, generated });
  const output = generated ? `Password reset for ${result.username}. Temporary password: ${password}\nThe user must change it at next login.` : `Password reset for ${result.username}.`;
  await cliMessage(output, `Password reset completed for ${result.username}.`);
}

async function isRuntimeAlreadyAvailable() {
  try {
    const configPath = path.join(dataRoot(), 'config', 'desktop.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiPort?: number };
    if (!config.apiPort) return false;
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      try { const response = await fetch(`http://127.0.0.1:${config.apiPort}/health`, { signal: AbortSignal.timeout(750) }); if (response.ok) return true; }
      catch { /* app may be starting or stopped */ }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  } catch { /* first run has no config yet */ }
  return false;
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
        (target.hostname === '127.0.0.1' || target.hostname === 'localhost');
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
  windowRef.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (level >= 2) startupDiagnostic(`Renderer console level ${level} (${sourceId}:${line}): ${message}`);
  });
  windowRef.webContents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
    if (isMainFrame) startupDiagnostic(`Renderer failed to load (${code}): ${description} at ${url}`);
  });
  void windowRef.loadURL(`http://127.0.0.1:${apiPort}/`).then(() => windowRef?.show()).catch((error) => {
    startupDiagnostic('Renderer could not load after API readiness.', error);
    startupDiagnostic('Native error dialog requested because the renderer failed to load.');
    void dialog.showMessageBox({ type: 'error', title: PRODUCT, message: 'Tickin is running but could not display the workspace.', detail: `Check ${path.join(dataRoot(), 'logs', 'desktop.log')} and ${path.join(dataRoot(), 'logs', 'api.log')}.` });
  });
  windowRef.on('closed', () => { windowRef = undefined; });
}

function createSplash() {
  splashRef = new BrowserWindow({ width: 420, height: 220, frame: false, resizable: false, center: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  splashRef.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<html><body style="margin:0;background:#28245f;color:white;font:16px Segoe UI,Arial;display:grid;place-items:center;height:100vh"><div style="text-align:center"><div style="font-size:30px;font-weight:700">Tickin</div><p>Starting your workspace…</p></div></body></html>'));
}

// Recovery commands run in their own short-lived Electron process. This lets
// the command reach an already-running local API and report its own exit code.
const hasLock = startupCli ? true : app.requestSingleInstanceLock();
if (!hasLock) app.quit();
else {
  app.on('second-instance', (_event, argv, _cwd, additionalData) => {
    const command = (additionalData as { cli?: CliCommand | null }).cli || parseCli(argv);
    if (command) {
      cliMode = true;
      const requestedRoot = command.dataDir ? path.resolve(command.dataDir) : dataRoot();
      if (path.resolve(requestedRoot).toLowerCase() !== path.resolve(dataRoot()).toLowerCase()) {
        void cliMessage('ERROR: The running Tickin instance uses a different data directory. Close it before using --data-dir.');
        return;
      }
      void runCli(command, false).catch((error) => cliMessage(`ERROR: ${error instanceof Error ? error.message : String(error)}`));
    } else if (windowRef) { if (windowRef.isMinimized()) windowRef.restore(); windowRef.focus(); }
  });
  app.whenReady().then(async () => {
    app.setName(PRODUCT);
    if (app.isPackaged) Menu.setApplicationMenu(null);
    process.on('uncaughtException', (error) => {
      startupDiagnostic('Uncaught main-process exception.', error);
      startupDiagnostic('Native error dialog requested for uncaught main-process exception.');
      void dialog.showMessageBox({ type: 'error', title: PRODUCT, message: `Tickin encountered a problem. Review ${path.join(dataRoot(), 'logs', 'desktop.log')} for details.` });
    });
    process.on('unhandledRejection', (reason) => startupDiagnostic('Unhandled main-process rejection.', reason));
    if (startupCli) {
      cliMode = true;
      try { await runCli(startupCli, !(await isRuntimeAlreadyAvailable())); app.quit(); }
      catch (error) { process.exitCode = 1; await cliMessage(`ERROR: ${error instanceof Error ? error.message : String(error)}`); app.quit(); }
      return;
    }
    createSplash();
    try {
      startupDiagnostic('Electron application ready.');
      await startRuntime();
      await waitForApi();
      createWindow();
      startupDiagnostic('Main window created.');
      splashRef?.close();
      splashRef = undefined;
    }
    catch (error) {
      startupDiagnostic('Startup failed.', error);
      startupDiagnostic('Native startup error dialog requested.');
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
      app.exit(process.exitCode ?? 0);
    })();
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0 && apiProcess) createWindow(); });
}
