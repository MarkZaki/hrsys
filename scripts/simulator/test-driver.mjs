import assert from 'node:assert/strict';
import { ZKTecoClient } from '../../apps/api/node_modules/@graphland/zkteco/dist/index.js';

const host = process.env.SIMULATOR_DRIVER_HOST || '127.0.0.1';
const port = Number(process.env.SIMULATOR_DRIVER_PORT || 4371);
const client = new ZKTecoClient({ ip: host, port, timeout: 15000, commKey: 0 });
try {
  await client.connect();
  const info = await client.getInfo();
  assert.equal(info.userCounts, 8, 'default device user count');
  const users = await client.getUsers();
  assert.equal(users.length, 8, 'default user list');
  const records = await client.getAttendances();
  assert.ok(Array.isArray(records), 'attendance response is an array');
  console.log(JSON.stringify({ connected: true, info, users: users.length, records: records.length }));
} finally {
  await client.disconnect().catch(() => undefined);
}
