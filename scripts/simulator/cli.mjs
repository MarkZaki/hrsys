import http from 'node:http';
const base = process.env.SIMULATOR_CONTROL_URL || 'http://127.0.0.1:8787';
const [command, ...args] = process.argv.slice(2);
const map = { state: ['GET', '/api/state'], reset: ['POST', '/api/reset', {}], clear: ['POST', '/api/clear', {}], failure: ['POST', '/api/failure', { mode: args[0] }], scenario: ['POST', '/api/scenario', { name: args[0] }], punch: ['POST', '/api/punch', JSON.parse(args[0] || '{}')], bulk: ['POST', '/api/bulk', { rows: JSON.parse(args[0] || '[]') }], clock: ['POST', '/api/clock', { offsetMs: Number(args[0] || 0) }] };
const request = map[command];
if (!request) { console.error('Usage: node scripts/simulator/cli.mjs <state|reset|clear|failure MODE|scenario NAME|punch JSON|bulk ROWS_JSON|clock OFFSET_MS>'); process.exit(2); }
const url = new URL(request[1], base); const body = request[2]; const req = http.request(url, { method: request[0], headers: body ? { 'content-type': 'application/json' } : {} }, (res) => { let output = ''; res.setEncoding('utf8'); res.on('data', (c) => output += c); res.on('end', () => { console.log(output); process.exitCode = res.statusCode < 300 ? 0 : 1; }); });
req.on('error', (error) => { console.error(error.message); process.exitCode = 1; }); if (body) req.write(JSON.stringify(body)); req.end();
