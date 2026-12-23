import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { ZKTecoClient } from '../../apps/api/node_modules/@graphland/zkteco/dist/index.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(root, '../..');
const freePort = () => new Promise((resolve, reject) => { const server = net.createServer(); server.once('error', reject); server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(() => resolve(port)); }); });
const tcpPort = await freePort(); const controlPort = await freePort();
const testStatePath = path.join(repo, '.dev', 'simulator', `contract-test-${process.pid}.json`);
const child = spawn(process.execPath, [path.join(root, 'server.mjs')], { cwd: repo, windowsHide: true, stdio: 'ignore', env: { ...process.env, SIMULATOR_TCP_PORT: String(tcpPort), SIMULATOR_CONTROL_PORT: String(controlPort), SIMULATOR_PROFILE: 'contract-test', SIMULATOR_STATE_FILE: testStatePath } });
const control = async (command, body = {}) => { const response = await fetch(`http://127.0.0.1:${controlPort}/api/${command}`, { method: command === 'state' ? 'GET' : 'POST', headers: { 'content-type': 'application/json' }, body: command === 'state' ? undefined : JSON.stringify(body) }); if (!response.ok) throw new Error(`Simulator control ${command} returned ${response.status}`); return response.json(); };
const client = (timeout = 2500) => new ZKTecoClient({ ip: '127.0.0.1', port: tcpPort, timeout, commKey: 0 });
try {
  let ready = false;
  for (let i = 0; i < 100; i++) { try { await control('state'); ready = true; break; } catch { await sleep(100); } }
  assert.ok(ready, 'simulator control plane becomes ready');
  await control('reset');
  const normal = client(); await normal.connect();
  assert.equal((await normal.getUsers()).length, 8);
  assert.equal((await normal.getAttendances()).length, 0);
  await normal.disconnect();
  const firstSession = client(); await firstSession.connect();
  const competingSession = client();
  await assert.rejects(() => competingSession.connect(), 'single-session profile refuses a concurrent connection');
  await firstSession.disconnect();
  await control('scenario', { name: 'large-log' });
  const large = client(); await large.connect();
  const info = await large.getInfo(); const records = await large.getAttendances();
  assert.equal(records.length, 10001, 'large log crosses chunk boundary without truncation');
  assert.equal(info.logCounts, records.length);
  const replay = await large.getAttendances(); assert.equal(replay.length, records.length, 'read-only full pulls replay the same records');
  await large.disconnect();
  for (const mode of ['truncated', 'corrupt', 'auth', 'timeout']) {
    await control('failure', { mode });
    const hostile = client(1200);
    await assert.rejects(async () => { await hostile.connect(); await hostile.getInfo(); }, `${mode} is surfaced as failure`);
    await hostile.disconnect().catch(() => undefined);
    await control('failure', { mode: 'none' });
  }
  console.log('Simulator contract passed: TCP handshake, users, empty/full chunked log, replay idempotency, truncated/corrupt/auth/timeout failures.');
} finally {
  child.kill();
  await fs.rm(testStatePath, { force: true });
}
