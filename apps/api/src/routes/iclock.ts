import { FastifyInstance } from 'fastify';
import prisma from '../prisma';

export interface AdmsPunch {
  pin: string;
  punchedAt: Date;
  statusRaw: string | null;
  verifyRaw: string | null;
  payloadRaw: string;
}

function localTimeToInstant(value: string, timeZone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const target = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  let guess = target;
  try {
    for (let i = 0; i < 4; i++) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess));
      const p = Object.fromEntries(parts.map((part) => [part.type, part.value]));
      guess += target - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    }
  } catch { return null; }
  const date = new Date(guess);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseAdmsAttendance(payload: string, timeZone: string): AdmsPunch[] {
  const rows: AdmsPunch[] = [];
  for (const line of payload.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const fields = line.split('\t');
    const pin = fields[0]?.trim();
    const punchedAt = localTimeToInstant(fields[1] || '', timeZone);
    if (!pin || !/^\d+$/.test(pin) || !punchedAt) continue;
    rows.push({ pin, punchedAt, statusRaw: fields[2] || null, verifyRaw: fields[3] || null, payloadRaw: line });
  }
  return rows;
}

export async function iclockRoutes(app: FastifyInstance) {
  app.get('/iclock/cdata', async (req, reply) => {
    const { SN } = req.query as { SN?: string };
    if (!SN || !await prisma.device.findFirst({ where: { serialNumber: SN, status: { not: 'archived' } }, select: { id: true } })) {
      return reply.code(404).send('Unknown device');
    }
    reply.type('text/plain; charset=utf-8');
    return `GET OPTION FROM: ${SN}\nATTLOGStamp=0\nOPERLOGStamp=0\nErrorDelay=30\nDelay=10\nTransTimes=00:00;14:05\nTransInterval=1\nTransFlag=AttLog\nRealtime=1\nEncrypt=0`;
  });

  app.post('/iclock/cdata', async (req, reply) => {
    const { SN, table } = req.query as { SN?: string; table?: string };
    const device = SN ? await prisma.device.findFirst({ where: { serialNumber: SN, status: { not: 'archived' } }, include: { branch: { select: { timezone: true } } } }) : null;
    if (!device) return reply.code(404).send('Unknown device');
    if (table?.toUpperCase() !== 'ATTLOG') return reply.type('text/plain').send('OK');
    const payload = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body ?? '');
    const rows = parseAdmsAttendance(payload, device.branch.timezone || 'Africa/Cairo');
    if (rows.length) await prisma.rawPunch.createMany({ data: rows.map((row) => ({ deviceId: device.id, ...row })), skipDuplicates: true });
    const now = new Date();
    await prisma.device.update({ where: { id: device.id }, data: { status: 'online', lastSeenAt: now, lastSyncAt: now } });
    reply.type('text/plain; charset=utf-8');
    return `OK: ${rows.length}`;
  });

  app.get('/iclock/getrequest', async (req, reply) => {
    const { SN } = req.query as { SN?: string };
    if (!SN || !await prisma.device.findFirst({ where: { serialNumber: SN, status: { not: 'archived' } }, select: { id: true } })) return reply.code(404).send('Unknown device');
    reply.type('text/plain; charset=utf-8');
    return 'OK';
  });
}
