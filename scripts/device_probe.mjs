import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { ZKTecoClient } from '../apps/api/node_modules/@graphland/zkteco/dist/index.js';

const args = process.argv.slice(2);
const value = (key, fallback) => { const i = args.indexOf(key); return i >= 0 ? args[i + 1] : fallback; };
const ip = value('--ip', '192.168.1.201');
const port = Number(value('--port', '4370'));
const output = path.resolve(value('--output', 'device-profile.json'));
const timeout = Number(value('--timeout', '10000'));
if (args.includes('--help')) {
  console.log('Read-only ZKTeco probe: node scripts/device_probe.mjs [--ip IPv4] [--port 4370] [--timeout ms] [--output path] [--test-second-session]');
  process.exit(0);
}
const rl = createInterface({ input: stdin, output: stdout });
const commKeyText = await rl.question('Comm Key (blank if none): ');
rl.close();
const commKey = Number(commKeyText || 0);
if (!Number.isInteger(commKey) || commKey < 0) throw new Error('Comm Key must be a non-negative integer.');
const client = new ZKTecoClient({ ip, port, timeout, commKey });
const samples = [];
const timed = async (name, action) => { const start = performance.now(); const result = await action(); const ms = Math.round(performance.now() - start); samples.push({ name, ms }); return result; };
let concurrent = { attempted: false };
try {
  const connectMs = await timed('connect', () => client.connect());
  void connectMs;
  const info = await timed('getInfo', () => client.getInfo());
  const users = await timed('getUsers', () => client.getUsers());
  const attendance = await timed('getAttendances', () => client.getAttendances());
  const deviceTime = await timed('getTime', () => client.getTime());
  const transport = client.connectionType || 'unknown';
  if (args.includes('--test-second-session')) {
    const second = new ZKTecoClient({ ip, port, timeout, commKey });
    concurrent = { attempted: true };
    try { await second.connect(); concurrent.result = 'accepted'; }
    catch (error) { concurrent.result = 'refused-or-failed'; concurrent.message = error.message; }
    finally { await second.disconnect().catch(() => undefined); }
  }
  await client.disconnect();
  const duration = samples.reduce((sum, sample) => sum + sample.ms, 0);
  const profile = {
    measuredAt: new Date().toISOString(), host: os.hostname(), ip, port, transport,
    info, users: users.length, attendance: attendance.length, deviceTime: deviceTime.toISOString(),
    clockOffsetMs: deviceTime.getTime() - Date.now(), samples,
    latencyMs: { totalReadMs: duration, maxCommandMs: Math.max(...samples.map((sample) => sample.ms)) }, concurrent,
    notes: 'Read-only probe. Values are observations, not protocol guarantees. Protect this file if device metadata is sensitive.',
  };
  await fs.writeFile(output, `${JSON.stringify(profile, null, 2)}\n`, { flag: 'w' });
  console.log(`Read-only probe complete: ${users.length} users, ${attendance.length} logs, ${duration} ms. Profile saved to ${output}`);
} finally {
  if (client.isConnected) await client.disconnect().catch(() => undefined);
}
