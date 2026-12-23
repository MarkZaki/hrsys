import { FastifyInstance } from 'fastify';
import prisma from '../prisma';
import { ensureDefaultBranch } from '../services/default-branch';
import { assertCompleteDeviceSnapshot, createZkClient, isDeviceBusy, validAttendanceLog, withDeviceQueue } from '../services/zk-device';
import { readGlobalRules } from '../services/rules';
import { isIP } from 'node:net';
import { devicePollReady, deviceRetryReady, getDeviceRetryStatus, recordDeviceFailure, recordDeviceSuccess, scheduleDevicePoll, tryAcquireManualSync } from '../services/device-polling';

export async function deviceRoutes(app: FastifyInstance) {
  let polling = false;
  // List devices
  app.get('/devices', async () => {
    const devices = await prisma.device.findMany({ include: { branch: true } });
    return devices.map((device) => ({ ...device, syncState: { busy: isDeviceBusy(device.id), ...getDeviceRetryStatus(device.id) } }));
  });

  // Get device by ID
  app.get('/devices/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const device = await prisma.device.findUnique({ where: { id }, include: { branch: true } });
    if (!device) return reply.code(404).send({ error: 'Device not found' });
    return device;
  });

  // Create device
  app.post('/devices', async (req, reply) => {
    const data = req.body as {
      branchId?: string;
      serialNumber: string;
      model?: string;
      firmware?: string;
      protocol?: string;
      ip?: string;
      port?: number;
      pollSeconds?: number;
      commKey?: string;
      isSimulator?: boolean;
    };
    if (data.isSimulator && process.env.SIMULATOR_ENABLED !== 'true') return reply.code(403).send({ error: 'Simulated devices require SIMULATOR_ENABLED=true.' });
    if (data.port !== undefined && (!Number.isInteger(data.port) || data.port < 1 || data.port > 65535)) return reply.code(400).send({ error: 'Device port must be between 1 and 65535.' });
    if (data.pollSeconds !== undefined && (!Number.isInteger(data.pollSeconds) || data.pollSeconds < 15 || data.pollSeconds > 7200)) return reply.code(400).send({ error: 'Poll interval must be between 15 and 7200 seconds.' });
    if (data.ip && isIP(data.ip) !== 4 && !(data.isSimulator && /^[a-z0-9.-]+$/i.test(data.ip))) return reply.code(400).send({ error: 'Device IP must be a valid IPv4 address (simulator devices may use a Compose hostname).' });
    const branchId = process.env.MULTI_BRANCH_ENABLED === 'true' ? data.branchId : (await ensureDefaultBranch()).id;
    if (!branchId) return reply.code(400).send({ error: 'A branch is required.' });
    const device = await prisma.device.create({ data: { ...data, pollSeconds: data.pollSeconds ?? 60, branchId } });
    return reply.code(201).send(device);
  });

  // Update device
  app.put('/devices/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const data = req.body as Partial<{
      branchId: string;
      serialNumber: string;
      model: string;
      firmware: string;
      protocol: string;
      ip: string | null;
      port: number;
      pollSeconds: number;
      commKey: string | null;
      status: string;
      isSimulator: boolean;
    }>;
    if (data.isSimulator && process.env.SIMULATOR_ENABLED !== 'true') return reply.code(403).send({ error: 'Simulated devices require SIMULATOR_ENABLED=true.' });
    if (data.port !== undefined && (!Number.isInteger(data.port) || data.port < 1 || data.port > 65535)) return reply.code(400).send({ error: 'Device port must be between 1 and 65535.' });
    if (data.pollSeconds !== undefined && (!Number.isInteger(data.pollSeconds) || data.pollSeconds < 15 || data.pollSeconds > 7200)) return reply.code(400).send({ error: 'Poll interval must be between 15 and 7200 seconds.' });
    if (data.ip && isIP(data.ip) !== 4 && !(data.isSimulator && /^[a-z0-9.-]+$/i.test(data.ip))) return reply.code(400).send({ error: 'Device IP must be a valid IPv4 address (simulator devices may use a Compose hostname).' });
    const updated = await prisma.device.update({ where: { id }, data });
    return updated;
  });

  // Soft‑delete (archive) device
  app.delete('/devices/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const archived = await prisma.device.update({
      where: { id },
      data: { status: 'archived' },
    });
    return archived;
  });

  app.post('/devices/:id/test-connection', async (req, reply) => {
    const device = await prisma.device.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!device) return reply.code(404).send({ error: 'Device not found.' });
    return withDeviceQueue(device.id, async () => {
    const rules = await readGlobalRules();
    const ip = device.ip || rules.checkInDeviceIp;
    let client: Awaited<ReturnType<typeof createZkClient>> | undefined;
    try {
      client = await createZkClient({ ip, port: device.port || 4370, timeout: 5000, commKey: Number(device.commKey || 0) });
      await client.connect(); const info = await client.getInfo(); const deviceTime = await client.getTime();
      await prisma.device.update({ where: { id: device.id }, data: { status: 'online', lastIp: ip, lastSeenAt: new Date() } });
      return { connected: true, ip, port: device.port || 4370, info, deviceTime };
    } catch (error) {
      await prisma.device.update({ where: { id: device.id }, data: { status: 'offline' } }).catch(() => undefined);
      return reply.code(502).send({ connected: false, ip, message: error instanceof Error ? error.message : 'Device connection failed.' });
    } finally { await client?.disconnect().catch(() => undefined); }
    });
  });

  app.post('/devices/:id/sync', async (req, reply) => {
    const device = await prisma.device.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!device) return reply.code(404).send({ error: 'Device not found.' });
    const retry = getDeviceRetryStatus(device.id);
    if (retry.retryInSeconds > 0) return reply.code(429).header('retry-after', retry.retryInSeconds).send({ error: retry.circuitOpen ? 'DEVICE_CIRCUIT_OPEN' : 'DEVICE_BACKOFF', retryInSeconds: retry.retryInSeconds });
    if (!tryAcquireManualSync(device.id)) return reply.code(429).send({ error: 'DEVICE_SYNC_DEBOUNCED' });
    return withDeviceQueue(device.id, async () => {
    const rules = await readGlobalRules(); const ip = device.ip || rules.checkInDeviceIp;
    let client: Awaited<ReturnType<typeof createZkClient>> | undefined;
    try {
      client = await createZkClient({ ip, port: device.port || 4370, timeout: 10000, commKey: Number(device.commKey || 0) });
      await client.connect();
      const info = await client.getInfo();
      const deviceUsers = await client.getUsers();
      const attendance = await client.getAttendances();
      assertCompleteDeviceSnapshot(info, deviceUsers, attendance);
      let mappedUsers = 0;
      const mappedPins = new Set<string>();
      for (const user of deviceUsers) {
        const userId = String(user.userId); const employee = await prisma.employee.findUnique({ where: { deviceUserId: Number(userId) } });
        await prisma.deviceUser.upsert({ where: { deviceId_userId: { deviceId: device.id, userId } }, update: { name: user.name, uid: user.uid }, create: { deviceId: device.id, userId, name: user.name, uid: user.uid } });
        if (employee && /^\d+$/.test(userId)) {
          const existingPin = await prisma.devicePin.findFirst({ where: { deviceId: device.id, pin: userId } });
          if (existingPin) await prisma.devicePin.update({ where: { id: existingPin.id }, data: { employeeId: employee.id } });
          else await prisma.devicePin.create({ data: { deviceId: device.id, pin: userId, employeeId: employee.id } });
          mappedPins.add(userId);
          mappedUsers++;
        }
      }
      let inserted = 0; let unmappedPunches = 0;
      for (const record of attendance) {
        const normalized = validAttendanceLog(record); if (!normalized) continue;
        if (!mappedPins.has(normalized.pin)) unmappedPunches++;
        const result = await prisma.rawPunch.createMany({ data: [{ deviceId: device.id, pin: normalized.pin, punchedAt: normalized.punchedAt, source: device.isSimulator ? 'simulator' : 'device', statusRaw: record.punch == null ? null : String(record.punch), verifyRaw: record.status == null ? null : String(record.status), payloadRaw: JSON.stringify(record) }], skipDuplicates: true });
        inserted += result.count;
        if (result.count) await confirmNearbyManualPunch(device.id, normalized.pin, normalized.punchedAt);
      }
      const now = new Date();
      await prisma.device.update({ where: { id: device.id }, data: { status: 'online', lastIp: ip, lastSeenAt: now, lastSyncAt: now } });
      recordDeviceSuccess(device.id);
      scheduleDevicePoll(device.id, device.pollSeconds || 60);
      return { synced: true, users: deviceUsers.length, mappedUsers, punchesRead: attendance.length, punchesInserted: inserted, unmappedPunches };
    } catch (error) {
      recordDeviceFailure(device.id);
      await prisma.device.update({ where: { id: device.id }, data: { status: 'offline' } }).catch(() => undefined);
      return reply.code(502).send({ synced: false, ip, message: error instanceof Error ? error.message : 'Device sync failed.' });
    } finally { await client?.disconnect().catch(() => undefined); }
    });
  });

  app.post('/devices/:id/sync-time', async (req, reply) => {
    const device = await prisma.device.findUnique({ where: { id: (req.params as { id: string }).id } });
    if (!device) return reply.code(404).send({ error: 'Device not found.' });
    return withDeviceQueue(device.id, async () => {
    const rules = await readGlobalRules();
    let client: Awaited<ReturnType<typeof createZkClient>> | undefined;
    try { client = await createZkClient({ ip: device.ip || rules.checkInDeviceIp, port: device.port || 4370, timeout: 5000, commKey: Number(device.commKey || 0) }); await client.connect(); await client.setTime(new Date()); return { synced: true, deviceTime: await client.getTime() }; }
    catch (error) { return reply.code(502).send({ error: error instanceof Error ? error.message : 'Device time sync failed.' }); }
    finally { await client?.disconnect().catch(() => undefined); }
    });
  });

  app.get('/devices/unmapped-punches', async () => {
    const rows = await prisma.rawPunch.findMany({ include: { device: { select: { id: true, serialNumber: true, ip: true } } }, orderBy: { punchedAt: 'desc' }, take: 1000 });
    const pins = await prisma.devicePin.findMany({ select: { deviceId: true, pin: true, employee: { select: { fullName: true, employeeCode: true } } } });
    const mapped = new Map(pins.map((p) => [`${p.deviceId}:${p.pin}`, p.employee]));
    return rows.filter((p) => p.deviceId !== null && !mapped.has(`${p.deviceId}:${p.pin}`)).map((p) => ({ ...p, deviceUser: null }));
  });

  app.get('/devices/:id/users', async (req, reply) => {
    const { id } = req.params as { id: string };
    if (!await prisma.device.findUnique({ where: { id }, select: { id: true } })) return reply.code(404).send({ error: 'Device not found.' });
    return prisma.deviceUser.findMany({ where: { deviceId: id }, orderBy: { userId: 'asc' } });
  });

  app.post('/devices/:id/import-attendance', async (req, reply) => {
    const { id } = req.params as { id: string };
    const device = await prisma.device.findUnique({ where: { id }, select: { id: true } });
    if (!device) return reply.code(404).send({ error: 'Device not found.' });
    const body = req.body as { rows?: Array<{ deviceUserId?: unknown; timestamp?: unknown; status?: unknown; verify?: unknown }> };
    if (!Array.isArray(body?.rows) || body.rows.length > 100000) return reply.code(400).send({ error: 'Provide a CSV-parsed rows array with at most 100,000 rows.' });
    const valid: Array<{ deviceId: string; pin: string; punchedAt: Date; source: string; statusRaw: string | null; verifyRaw: string | null; payloadRaw: string }> = [];
    for (const row of body.rows) {
      const normalized = validAttendanceLog({ deviceUserId: String(row.deviceUserId ?? ''), recordTime: new Date(String(row.timestamp ?? '')) });
      if (normalized) valid.push({ deviceId: id, pin: normalized.pin, punchedAt: normalized.punchedAt, source: 'import', statusRaw: row.status == null ? null : String(row.status), verifyRaw: row.verify == null ? null : String(row.verify), payloadRaw: JSON.stringify(row) });
    }
    let imported = 0;
    for (let i = 0; i < valid.length; i += 500) imported += (await prisma.rawPunch.createMany({ data: valid.slice(i, i + 500), skipDuplicates: true })).count;
    return { received: body.rows.length, valid: valid.length, imported, duplicates: valid.length - imported };
  });

  const pollTimer = setInterval(async () => {
    if (polling) return;
    polling = true;
    try {
      const [devices, rules] = await Promise.all([prisma.device.findMany({ where: { protocol: 'zkteco', status: { not: 'archived' } } }), readGlobalRules()]);
      for (const device of devices) {
        const pollSeconds = Math.min(7200, Math.max(15, device.pollSeconds || 60));
        if (!device.ip && !rules.checkInDeviceIp) continue;
        if (!deviceRetryReady(device.id)) continue;
        if (!devicePollReady(device.id, pollSeconds) || isDeviceBusy(device.id)) continue;
        await withDeviceQueue(device.id, async () => {
        let client: Awaited<ReturnType<typeof createZkClient>> | undefined;
        try {
          client = await createZkClient({ ip: device.ip || rules.checkInDeviceIp, port: device.port || 4370, timeout: 5000, commKey: Number(device.commKey || 0) });
          await client.connect();
          const info = await client.getInfo();
          const deviceUsers = await client.getUsers();
          const logs = await client.getAttendances();
          assertCompleteDeviceSnapshot(info, deviceUsers, logs);
          for (const user of deviceUsers) {
            const userId = String(user.userId);
            await prisma.deviceUser.upsert({ where: { deviceId_userId: { deviceId: device.id, userId } }, update: { name: user.name, uid: user.uid }, create: { deviceId: device.id, userId, name: user.name, uid: user.uid } });
            if (!/^\d+$/.test(userId)) continue;
            const employee = await prisma.employee.findUnique({ where: { deviceUserId: Number(userId) }, select: { id: true } });
            if (!employee) continue;
            const pin = await prisma.devicePin.findFirst({ where: { deviceId: device.id, pin: userId } });
            if (pin) await prisma.devicePin.update({ where: { id: pin.id }, data: { employeeId: employee.id } });
            else await prisma.devicePin.create({ data: { deviceId: device.id, pin: userId, employeeId: employee.id } });
          }
          for (const record of logs) {
            const normalized = validAttendanceLog(record); if (!normalized) continue;
            const inserted = await prisma.rawPunch.createMany({ data: [{ deviceId: device.id, pin: normalized.pin, punchedAt: normalized.punchedAt, source: device.isSimulator ? 'simulator' : 'device', statusRaw: record.punch == null ? null : String(record.punch), verifyRaw: record.status == null ? null : String(record.status), payloadRaw: JSON.stringify(record) }], skipDuplicates: true });
            if (inserted.count) await confirmNearbyManualPunch(device.id, normalized.pin, normalized.punchedAt);
          }
          const now = new Date(); await prisma.device.update({ where: { id: device.id }, data: { status: 'online', lastIp: device.ip || rules.checkInDeviceIp, lastSeenAt: now, lastSyncAt: now } });
          recordDeviceSuccess(device.id);
          scheduleDevicePoll(device.id, pollSeconds);
        } catch (error) {
          const retryIn = recordDeviceFailure(device.id);
          await prisma.device.update({ where: { id: device.id }, data: { status: 'offline' } }).catch(() => undefined);
          app.log.warn({ deviceId: device.id, retryInSeconds: retryIn, err: error }, 'ZKTeco polling failed; retry scheduled');
        } finally { await client?.disconnect().catch(() => undefined); }
        });
      }
    } catch (error) { app.log.error({ err: error }, 'ZKTeco polling loop failed'); }
    finally { polling = false; }
  }, 15_000);
  pollTimer.unref();
}

async function confirmNearbyManualPunch(deviceId: string, pin: string, punchedAt: Date) {
  const [mapping, rules] = await Promise.all([
    prisma.devicePin.findFirst({ where: { deviceId, pin }, select: { employeeId: true } }),
    readGlobalRules(),
  ]);
  if (!mapping) return;
  const rawWindow = Number(rules.duplicatePunchWindow || 0);
  const unit = String(rules.duplicatePunchWindowUnit);
  const factor = unit === 'hours' ? 60 : unit === 'days' ? 1440 : 1;
  const windowMs = Math.max(0, rawWindow * factor) * 60_000;
  if (!windowMs) return;
  const manual = await prisma.rawPunch.findMany({ where: { employeeId: mapping.employeeId, source: 'manual', voidedAt: null, confirmedByDeviceId: null, punchedAt: { gte: new Date(punchedAt.getTime() - windowMs), lte: new Date(punchedAt.getTime() + windowMs) } }, select: { id: true, punchedAt: true } });
  const match = manual.find((row) => Math.abs(row.punchedAt.getTime() - punchedAt.getTime()) <= windowMs);
  if (match) {
    const devicePunch = await prisma.rawPunch.findUnique({ where: { deviceId_pin_punchedAt: { deviceId, pin, punchedAt } }, select: { id: true } });
    if (devicePunch) await prisma.rawPunch.update({ where: { id: match.id }, data: { confirmedByDeviceId: deviceId, confirmedByPunchId: devicePunch.id, conflictResolution: 'auto_confirmed' } });
  }
}
