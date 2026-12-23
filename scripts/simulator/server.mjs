import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const statePath = process.env.SIMULATOR_STATE_FILE || path.join(root, '../../.dev/simulator/state.json');
const serial = process.env.SIMULATOR_SERIAL || 'SIM-MEETING2-PULL';
const model = process.env.SIMULATOR_MODEL || 'ZKTeco Eco';
const firmware = process.env.SIMULATOR_FIRMWARE || 'SIM-1.0';
const tcpPort = Number(process.env.SIMULATOR_TCP_PORT || 4370);
const controlPort = Number(process.env.SIMULATOR_CONTROL_PORT || 8787);
const profileName = process.env.SIMULATOR_PROFILE || 'eco-terminal-strict';
let profile = {};
try { profile = JSON.parse(fs.readFileSync(path.join(root, 'profiles', `${profileName}.json`), 'utf8')); }
catch { console.error(`Unknown simulator profile: ${profileName}`); process.exit(1); }
if ((process.env.APP_ENV === 'production' || process.env.NODE_ENV === 'production') && process.env.SIMULATOR_ALLOW_PRODUCTION !== 'true') {
  console.error('SIMULATOR refuses to start in production. Set SIMULATOR_ALLOW_PRODUCTION=true only for an explicitly isolated test database.');
  process.exit(1);
}
let nextSessionId = 1942;
let lastConnectionAt = 0;
const connectedSockets = new Set();
const maxChunk = Number(profile.maxChunkBytes || 65472);
const transferData = new WeakMap();
const prefix = Buffer.from([0x50, 0x50, 0x82, 0x7d, 0, 0, 0, 0]);

function loadState() {
  try { return JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch { return { clockOffsetMs: 0, failure: 'none', users: Array.from({ length: 8 }, (_, i) => ({ uid: i + 1, userId: String(9001 + i), name: `Demo employee ${i + 1}` })), logs: [] }; }
}
let state = loadState();
function save() { fs.mkdirSync(path.dirname(statePath), { recursive: true }); fs.writeFileSync(statePath, JSON.stringify(state, null, 2)); }
function deviceTime() { return new Date(Date.now() + Number(state.clockOffsetMs || 0)); }
function dateInCairo(days = 0) { const now = new Date(); const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days)); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
function cairoStamp(days, hour, minute = 0) { return new Date(`${dateInCairo(days)}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+02:00`).toISOString(); }
function makeScenario(name, uid = '9001') {
  const shifts = [{ in: 9, out: 17 }, { in: 9, out: 17 }, { in: 9, out: 17 }, { in: 8, out: 16 }, { in: 10, out: 18 }, { in: 14, out: 22 }, { in: 16, out: 0 }, { in: 9, out: 17 }];
  const rows = []; const add = (deviceUserId, days, hour, minute = 0, punch = 1) => rows.push({ deviceUserId: String(deviceUserId), recordTime: cairoStamp(days, hour, minute), status: 1, punch });
  if (name === 'normal-week') { for (let day = -4; day <= 0; day++) for (let i = 0; i < 8; i++) { const shift = shifts[i]; if (!(i === 2 && day === -2)) add(9001 + i, day, shift.in, i === 1 && day === -1 ? 20 : 0, 1); if (!(i === 7 && day === -3)) add(9001 + i, day + (shift.out <= shift.in ? 1 : 0), shift.out, i === 3 && day === -2 ? 40 : i === 4 && day === -1 ? 30 : 0, 0); } }
  else if (name === 'boundary-day') for (let i = 0; i < 3; i++) { add(9001 + i, 0, 9, 14 + i, 1); add(9001 + i, 0, 17, 0, 0); }
  else if (name === 'late-arrivals') for (let i = 0; i < 3; i++) { add(9001 + i, 0, 9, 14 + i, 1); add(9001 + i, 0, 17, 0, 0); }
  else if (name === 'early-departures') { add(uid, 0, 9, 0, 1); add(uid, 0, 16, 30, 0); }
  else if (name === 'overtime') { add(uid, 0, 9, 0, 1); add(uid, 0, 19, 0, 0); }
  else if (name === 'night-shift') { add('9007', 0, 16, 0, 1); add('9007', 1, 0, 30, 0); }
  else if (name === 'single-punch' || name === 'missing-checkout') add(uid, 0, 9, 5, 1);
  else if (name === 'duplicate-punches') { add(uid, 0, 9, 0, 1); add(uid, 0, 9, 0, 0); }
  else if (name === 'unknown-id') add('999999', 0, 9, 0, 1);
  else if (name === 'employee-no-shift') add('999998', 0, 9, 0, 1);
  else if (name === 'off-day-work') { add('9001', 2, 9, 0, 1); add('9001', 2, 17, 0, 0); }
  else if (name === 'employee-rule-override') { add('9008', 0, 9, 20, 1); add('9008', 0, 17, 0, 0); }
  else if (name === 'large-log' || name === 'load-test') {
    const count = name === 'large-log' ? 10001 : 150 * 30 * 2;
    for (let i = 0; i < count; i++) { const person = 9001 + (i % (name === 'large-log' ? 8 : 150)); const day = -Math.floor(i / 300) - 1; const off = i % 2 ? 17 : 9; add(person, day, off, i % 60, i % 2 ? 0 : 1); }
    const maxId = name === 'large-log' ? 8 : 150; for (let i = 0; i < maxId; i++) if (!state.users.some((user) => user.userId === String(9001 + i))) state.users.push({ uid: i + 1, userId: String(9001 + i), name: `Load employee ${i + 1}` });
  }
  else if (name === 'chaos-day') { add('9001', 0, 9, 0, 1); add('9001', 0, 9, 0, 0); add('9002', 0, 9, 30, 1); add('999999', 0, 9, 0, 1); add('9004', 0, 8, 0, 1); add('9004', 0, 15, 30, 0); add('9005', 0, 10, 0, 1); add('9005', 0, 20, 0, 0); add('9007', 0, 16, 0, 1); add('9007', 1, 0, 30, 0); }
  else throw new Error(`Unknown scenario: ${name}`);
  return rows;
}
function checksum(buf) { let sum = 0; for (let i = 0; i < buf.length; i += 2) sum = (sum + (i === buf.length - 1 ? buf[i] : buf.readUInt16LE(i))) % 65535; return (65535 - sum - 1) & 0xffff; }
function packet(command, payload = Buffer.alloc(0), sid = sessionId, reply = 1) {
  const body = Buffer.alloc(8 + payload.length); body.writeUInt16LE(command, 0); body.writeUInt16LE(0, 2); body.writeUInt16LE(sid, 4); body.writeUInt16LE(reply, 6); payload.copy(body, 8); body.writeUInt16LE(checksum(body), 2);
  const head = Buffer.from(prefix); head.writeUInt16LE(body.length, 4); return Buffer.concat([head, body]);
}
function ack(command = 2000, payload = Buffer.alloc(0), sid = sessionId, reply = 1) { return packet(command, payload, sid, reply); }
function encodeTime(date) { return (((date.getFullYear() % 100 * 12 * 31 + date.getMonth() * 31 + date.getDate() - 1) * 86400) + (date.getHours() * 60 + date.getMinutes()) * 60 + date.getSeconds()) >>> 0; }
function encodeUser(user) { const b = Buffer.alloc(72); b.writeUInt16LE(Number(user.uid) || 0, 0); b.writeUInt8(0, 2); b.write(String(user.name || '').slice(0, 24), 11, 24, 'ascii'); b.writeUInt32LE(0, 35); b.write(String(user.userId).slice(0, 9), 48, 9, 'ascii'); return b; }
function encodeLog(log) { const b = Buffer.alloc(40); b.writeUInt16LE(Number(log.uid) || 0, 0); b.write(String(log.deviceUserId).slice(0, 24), 2, 24, 'ascii'); b.writeUInt8(Number(log.status) || 1, 26); b.writeUInt32LE(encodeTime(new Date(log.recordTime)), 27); b.writeUInt8(Number(log.punch) || 1, 31); b[35] = 0xff; return b; }
function dataFor(requestPayload) {
  const isAttendance = requestPayload.includes(13);
  if (isAttendance) {
    const rows = state.logs.map(encodeLog); const body = Buffer.alloc(4); body.writeUInt32LE(rows.length * 40); return Buffer.concat([body, ...rows]);
  }
  const rows = state.users.map(encodeUser); const body = Buffer.alloc(4); body.writeUInt32LE(rows.length * 72); return Buffer.concat([body, ...rows]);
}
function parseFrame(buf) {
  if (buf.length < 16 || !buf.subarray(0, 4).equals(prefix.subarray(0, 4))) return null;
  const payloadLength = buf.readUInt16LE(4); const frameLength = 8 + payloadLength;
  if (buf.length < frameLength) return null;
  const body = buf.subarray(8, frameLength);
  return { length: frameLength, command: body.readUInt16LE(0), sid: body.readUInt16LE(4), reply: body.readUInt16LE(6), payload: body.subarray(8) };
}
function respond(socket, req) {
  if (state.failure === 'timeout') return;
  let response; let delayMs = 0;
  switch (req.command) {
    case 1000: socket.sessionId = nextSessionId++ & 0xffff; response = ack(state.failure === 'auth' ? 2005 : 2000, Buffer.from([0, 0, socket.sessionId & 255, socket.sessionId >> 8]), socket.sessionId, req.reply); break;
    case 1102: response = state.failure === 'auth' ? ack(2005, Buffer.alloc(0), socket.sessionId, req.reply) : ack(2000, Buffer.alloc(0), socket.sessionId, req.reply); break;
    case 50: { const b = Buffer.alloc(76); b.writeUInt32LE(state.users.length, 16); b.writeUInt32LE(state.logs.length, 32); b.writeUInt32LE(Number(profile.capacity || 100000), 64); response = ack(2000, b, socket.sessionId, req.reply); break; }
    case 201: { const b = Buffer.alloc(4); b.writeUInt32LE(encodeTime(deviceTime())); response = ack(2000, b, socket.sessionId, req.reply); break; }
    case 202: if (req.payload.length >= 4) state.clockOffsetMs = (Number(req.payload.readUInt32LE(0)) - encodeTime(new Date())) * 1000; save(); response = ack(2000, Buffer.alloc(0), socket.sessionId, req.reply); break;
    case 1503: { const data = dataFor(req.payload); transferData.set(socket, data); if (data.length <= maxChunk) response = packet(1501, data, socket.sessionId, req.reply); else { const prep = Buffer.alloc(5); prep.writeUInt32LE(data.length, 1); response = packet(1500, prep, socket.sessionId, req.reply); } break; }
    case 1504: { const data = transferData.get(socket) || Buffer.alloc(0); const offset = req.payload.readUInt32LE(0); const size = req.payload.readUInt32LE(4); const metadata = Buffer.alloc(8); metadata.writeUInt32LE(offset, 0); response = packet(1501, Buffer.concat([metadata, data.subarray(offset, offset + size)]), socket.sessionId, req.reply); delayMs = Math.floor(offset / maxChunk) * Number(profile.chunkLatencyMs || 0); break; }
    case 1502: transferData.delete(socket); response = ack(2000, Buffer.alloc(0), socket.sessionId, req.reply); break;
    case 1001: case 1002: case 1003: case 1013: case 2014: case 15: response = ack(2000, Buffer.alloc(0), socket.sessionId, req.reply); break;
    default: response = ack(2000, Buffer.alloc(0), socket.sessionId, req.reply); break;
  }
  if (state.failure === 'slow') setTimeout(() => socket.write(response), Number(state.slowMs || 6000));
  else if (state.failure === 'truncated') { socket.write(response.subarray(0, Math.min(11, response.length))); socket.destroy(); }
  else if (state.failure === 'corrupt') { response[8] ^= 0xff; socket.write(response); }
  else if (delayMs) setTimeout(() => socket.write(response), delayMs);
  else socket.write(response);
}
const tcp = net.createServer((socket) => {
  socket.setNoDelay(true);
  if (connectedSockets.size >= Number(profile.maxSessions || 1) || Date.now() - lastConnectionAt < Number(profile.minimumConnectIntervalMs || 0)) { socket.destroy(); return; }
  lastConnectionAt = Date.now(); connectedSockets.add(socket);
  if (Number(profile.idleTimeoutMs) > 0) socket.setTimeout(Number(profile.idleTimeoutMs), () => socket.destroy());
  socket.on('close', () => { connectedSockets.delete(socket); transferData.delete(socket); });
  if (state.failure === 'offline' || (state.failure === 'flapping' && Math.floor(Date.now() / (state.flapSeconds * 1000 || 10000)) % 2 === 0)) { socket.destroy(); return; }
  if (state.failure === 'reboot') { if (state.clearOnReboot) state.logs = []; state.failure = 'none'; save(); socket.destroy(); return; }
  let pending = Buffer.alloc(0);
  socket.on('data', (chunk) => {
    pending = Buffer.concat([pending, chunk]);
    while (true) { const frame = parseFrame(pending); if (!frame) break; pending = pending.subarray(frame.length); respond(socket, frame); }
  });
});
tcp.listen(tcpPort, '0.0.0.0', () => console.log(`SIMULATOR ${serial} TCP listening on ${tcpPort}`));

const page = `<!doctype html><meta charset="utf-8"><title>SIMULATOR</title><style>body{font:16px system-ui;max-width:900px;margin:2rem auto;padding:0 1rem}button,input,select{font:inherit;padding:.55rem;margin:.25rem}pre{background:#f4f4f6;padding:1rem;overflow:auto}.badge{background:#6d5ce7;color:white;border-radius:1rem;padding:.3rem .7rem}</style><h1><span class="badge">SIMULATOR</span> Device control</h1><p>This is test hardware. Punches generated here are simulation data.</p><div><input id="uid" value="9001" aria-label="Device user ID"><input id="time" type="datetime-local"><button onclick="punch()">Fire punch</button></div><div><select id="scenario"><option>normal-week</option><option>boundary-day</option><option>chaos-day</option><option>duplicate-punches</option><option>unknown-id</option><option>single-punch</option></select><button onclick="scenario()">Run scenario</button><select id="failure"><option>none</option><option>offline</option><option>timeout</option><option>slow</option><option>truncated</option><option>corrupt</option><option>auth</option></select><button onclick="fail()">Set failure</button><button onclick="reset()">Reset seeded state</button></div><pre id="state">Loading…</pre><script>async function call(path,body){let r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined});return r.json()}async function refresh(){document.querySelector('#state').textContent=JSON.stringify(await call('state'),null,2)}async function punch(){await call('punch',{deviceUserId:document.querySelector('#uid').value,recordTime:document.querySelector('#time').value?new Date(document.querySelector('#time').value).toISOString():new Date().toISOString()});refresh()}async function scenario(){await call('scenario',{name:document.querySelector('#scenario').value});refresh()}async function fail(){await call('failure',{mode:document.querySelector('#failure').value});refresh()}async function reset(){await call('reset',{});refresh()}refresh();setInterval(refresh,3000)</script>`;
const cors = { 'access-control-allow-origin': process.env.SIMULATOR_CORS_ORIGIN || 'http://localhost:5173', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type,authorization' };
const control = http.createServer((req, res) => {
  res.setHeader('access-control-allow-origin', cors['access-control-allow-origin']); res.setHeader('access-control-allow-methods', cors['access-control-allow-methods']); res.setHeader('access-control-allow-headers', cors['access-control-allow-headers']);
  if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }
  if (req.method === 'GET' && req.url === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page); return; }
  const send = (code, body) => res.writeHead(code, { ...cors, 'content-type': 'application/json' }).end(JSON.stringify(body));
  let raw = ''; req.on('data', (chunk) => { raw += chunk; if (raw.length > 32_000_000) req.destroy(); }); req.on('end', () => {
    const body = raw ? JSON.parse(raw) : {};
    if (req.url === '/api/state' && req.method === 'GET') return send(200, { serial, model, firmware, profile: profile.name, sessions: connectedSockets.size, tcpPort, deviceClock: deviceTime().toISOString(), failure: state.failure, users: state.users, logs: state.logs, count: state.logs.length });
    if (req.url === '/api/punch' && req.method === 'POST') { const item = { uid: Number(body.uid || state.logs.length + 1), deviceUserId: String(body.deviceUserId || ''), recordTime: new Date(body.recordTime || Date.now()).toISOString(), status: Number(body.status ?? 1), punch: Number(body.punch ?? 1) }; if (!/^\d+$/.test(item.deviceUserId) || Number.isNaN(Date.parse(item.recordTime))) return send(400, { error: 'A numeric device user ID and valid timestamp are required.' }); state.logs.push(item); save(); return send(201, item); }
    if (req.url === '/api/bulk' && req.method === 'POST') { const rows = Array.isArray(body.rows) ? body.rows : typeof body.csv === 'string' ? body.csv.split(/\r?\n/).filter(Boolean).map((line) => { const [deviceUserId, recordTime, status, punch] = line.split(/[\t,]/); return { deviceUserId, recordTime, status, punch }; }) : null; if (!rows || rows.length > 150000) return send(400, { error: 'Provide at most 150,000 rows in rows or csv.' }); const added = []; const errors = []; for (const [i, row] of rows.entries()) { const deviceUserId = String(row.deviceUserId || ''); const parsed = new Date(row.recordTime || ''); if (!/^\d+$/.test(deviceUserId) || Number.isNaN(parsed.getTime())) { errors.push(i + 1); continue; } added.push({ uid: state.logs.length + added.length + 1, deviceUserId, recordTime: parsed.toISOString(), status: Number(row.status ?? 1), punch: Number(row.punch ?? 1) }); } state.logs.push(...added); save(); return send(200, { inserted: added.length, invalidRows: errors }); }
    if (req.url === '/api/users' && req.method === 'POST') { if (!Array.isArray(body.users)) return send(400, { error: 'Provide a users array.' }); for (const [i, user] of body.users.entries()) { const userId = String(user.userId || ''); if (!/^\d+$/.test(userId)) continue; const value = { uid: Number(user.uid || i + 1), userId, name: String(user.name || `User ${userId}`) }; const oldIndex = state.users.findIndex((item) => item.userId === userId); if (oldIndex < 0) state.users.push(value); else state.users[oldIndex] = value; } save(); return send(200, { users: state.users.length }); }
    if (req.url === '/api/scenario' && req.method === 'POST') { const name = String(body.name || 'normal-week'); try { const list = makeScenario(name, String(body.deviceUserId || '9001')); const added = list.map((row) => ({ uid: state.logs.length + 1, ...row })); state.logs.push(...added); save(); return send(200, { name, inserted: added.length }); } catch (error) { return send(400, { error: error.message }); } }
    if (req.url === '/api/failure' && req.method === 'POST') { const modes = ['none', 'offline', 'timeout', 'slow', 'truncated', 'corrupt', 'auth', 'flapping', 'reboot']; if (!modes.includes(body.mode)) return send(400, { error: 'Unsupported failure mode.', modes }); state.failure = body.mode; state.slowMs = Math.max(100, Number(body.slowMs) || 6000); state.flapSeconds = Math.max(1, Number(body.flapSeconds) || 10); state.clearOnReboot = Boolean(body.clearOnReboot); save(); return send(200, { failure: state.failure }); }
    if (req.url === '/api/clock' && req.method === 'POST') { state.clockOffsetMs = Number(body.offsetMs || 0); save(); return send(200, { deviceClock: deviceTime().toISOString() }); }
    if (req.url === '/api/clear' && req.method === 'POST') { state.logs = []; save(); return send(200, { cleared: true }); }
    if (req.url === '/api/reset' && req.method === 'POST') { state = { clockOffsetMs: 0, failure: 'none', users: Array.from({ length: 8 }, (_, i) => ({ uid: i + 1, userId: String(9001 + i), name: `Demo employee ${i + 1}` })), logs: [] }; save(); return send(200, { reset: true }); }
    if (req.url === '/api/snapshot' && req.method === 'GET') return send(200, state);
    if (req.url === '/api/restore' && req.method === 'POST') { if (!body.state || !Array.isArray(body.state.users) || !Array.isArray(body.state.logs)) return send(400, { error: 'Invalid state snapshot.' }); state = body.state; save(); return send(200, { restored: true }); }
    return send(404, { error: 'Not found.' });
  });
});
control.listen(controlPort, '0.0.0.0', () => console.log(`SIMULATOR control API listening on ${controlPort}`));
save();
