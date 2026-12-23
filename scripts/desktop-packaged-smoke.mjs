import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const root = path.resolve(import.meta.dirname, '..');
const platform = process.platform;
const executable = platform === 'win32'
  ? path.join(root, 'release', 'win-unpacked', 'Tickin.exe')
  : platform === 'darwin'
    ? fs.readdirSync(path.join(root, 'release')).filter((name) => /^mac(?:-|$)/.test(name))
      .map((name) => path.join(root, 'release', name, 'Tickin.app', 'Contents', 'MacOS', 'Tickin'))
      .find((candidate) => fs.existsSync(candidate))
    : path.join(root, 'release', 'linux-unpacked', 'tickin');
if (!fs.existsSync(executable)) throw new Error(`Packaged app not found: ${executable}`);
const dataDir = path.join(root, '.dev', 'desktop-runtime-smoke');
const configPath = path.join(dataDir, 'config', 'desktop.json');
if (!fs.existsSync(configPath)) throw new Error('Run smoke-runtime first to prepare isolated, seeded smoke data.');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const appEnv = { ...process.env, TICKIN_DATA_DIR: dataDir };
delete appEnv.ELECTRON_RUN_AS_NODE;
const consoleLogPath = path.join(root, '.dev', 'desktop-runtime-smoke', 'electron-console.log');
fs.mkdirSync(path.dirname(consoleLogPath), { recursive: true });
const previousDesktopLogBytes = (() => { try { return fs.statSync(path.join(dataDir, 'logs', 'desktop.log')).size; } catch { return 0; } })();
const app = spawn(executable, ['--enable-logging=stderr'], { env: appEnv, detached: platform !== 'win32', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
for (const stream of [app.stdout, app.stderr]) stream?.on('data', (chunk) => fs.appendFileSync(consoleLogPath, chunk));
const started = Date.now();
let failure;
try {
  let html;
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (app.exitCode !== null) throw new Error(`Packaged app exited during startup (${app.exitCode}).`);
    try {
      const response = await fetch(`http://127.0.0.1:${config.apiPort}/`);
      if (response.ok) { html = await response.text(); break; }
    } catch { /* waiting for bundled PostgreSQL, schema and API */ }
    await delay(300);
  }
  if (!html?.includes('Tickin')) throw new Error('Packaged app did not serve the UI before timeout.');
  const css = html.match(/(?:src|href)="([^"]+\.css)"/)?.[1];
  const js = html.match(/(?:src|href)="([^"]+\.js)"/)?.[1];
  for (const asset of [css, js].filter(Boolean)) {
    const response = await fetch(new URL(asset, `http://127.0.0.1:${config.apiPort}/`));
    if (!response.ok) throw new Error(`Packaged asset failed: ${asset} (${response.status})`);
  }
  const health = await fetch(`http://127.0.0.1:${config.apiPort}/health`);
  if (!health.ok) throw new Error(`Packaged API health failed: ${health.status}`);
  if (!health.headers.get('content-security-policy')?.includes("default-src 'self'")) throw new Error('Packaged CSP header missing.');
  const desktopLog = path.join(dataDir, 'logs', 'desktop.log');
  const currentDesktopLog = fs.existsSync(desktopLog) ? fs.readFileSync(desktopLog, 'utf8').slice(previousDesktopLogBytes) : '';
  if (/Native (?:startup )?error dialog requested|Startup failed\.|Uncaught main-process exception|Renderer failed to load|Renderer could not load/i.test(currentDesktopLog)) {
    throw new Error(`Packaged startup logged an error/dialog request. Review ${desktopLog} and ${consoleLogPath}.`);
  }
  console.log(`Packaged Electron app smoke passed. Startup to HTTP UI: ${((Date.now() - started) / 1000).toFixed(2)}s.`);
} catch (error) { failure = error; }
finally {
  if (platform === 'win32' && app.pid) spawnSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { windowsHide: true });
  else if (app.pid) { try { process.kill(-app.pid, 'SIGTERM'); } catch {} }
  await Promise.race([new Promise((resolve) => app.once('exit', resolve)), delay(6000)]);
  if (app.exitCode === null && platform !== 'win32' && app.pid) { try { process.kill(-app.pid, 'SIGKILL'); } catch {} }
}
if (failure) throw failure;
