import { FastifyInstance } from 'fastify';
import prisma from '../prisma';
import { readGlobalRules } from '../services/rules';
import { classifyAttendance, deduplicatePunches } from '../services/attendance-classifier';

const dayStart = (day: string) => new Date(`${day}T00:00:00.000Z`);
const plusDays = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000);
const minutes = (value: string) => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };
function atMinute(day: Date, minute: number) { return new Date(day.getTime() + minute * 60_000); }
function localShiftInstant(day: Date, minute: number, timezone: string) {
  const target = day.getTime() + minute * 60_000;
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess));
    const p = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const shown = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
    guess += target - shown;
  }
  return new Date(guess);
}
function toMinutes(value: number, unit: unknown) { return Math.round(value * (unit === 'hours' ? 60 : unit === 'days' ? 1440 : 1)); }
function weekday(date: Date) { return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][date.getUTCDay()]; }

export async function attendanceRoutes(app: FastifyInstance) {
  app.get('/attendance', async (request, reply) => {
    const { date, employeeId, status } = request.query as { date?: string; employeeId?: string; status?: string };
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(dayStart(date).getTime())) return reply.code(400).send({ error: 'Use date=YYYY-MM-DD.' });
    const day = dayStart(date); const next = plusDays(day, 1);
    const employees = await prisma.employee.findMany({ where: { status: 'active', ...(employeeId ? { id: employeeId } : {}) }, orderBy: { fullName: 'asc' } });
    const employeeIds = employees.map((e) => e.id);
    const [assignments, existingRows, holiday, pins, globalRules, overrides, branch] = await Promise.all([
      prisma.shiftAssignment.findMany({ where: { employeeId: { in: employeeIds }, effectiveFrom: { lte: day }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: day } }] }, orderBy: { effectiveFrom: 'desc' } }),
      prisma.attendanceRecord.findMany({ where: { employeeId: { in: employeeIds }, workDate: day } }),
      prisma.publicHoliday.findUnique({ where: { date: day } }),
      prisma.devicePin.findMany({ where: { employeeId: { in: employeeIds } }, select: { employeeId: true, deviceId: true, pin: true } }),
      readGlobalRules(),
      prisma.employeeRuleOverride.findMany({ where: { employeeId: { in: employeeIds } } }),
      prisma.branch.findFirst({ where: { code: 'DEFAULT' }, select: { timezone: true } }),
    ]);
    const rawPunches = await prisma.rawPunch.findMany({ where: { OR: pins.map((p) => ({ deviceId: p.deviceId, pin: p.pin })), punchedAt: { gte: plusDays(day, -1), lt: plusDays(next, 1) } }, orderBy: { punchedAt: 'asc' } });
    const pinEmployee = new Map(pins.map((p) => [`${p.deviceId}:${p.pin}`, p.employeeId]));
    const punchByEmployee = new Map<string, Date[]>();
    for (const raw of rawPunches) { const id = pinEmployee.get(`${raw.deviceId}:${raw.pin}`); if (id) punchByEmployee.set(id, [...(punchByEmployee.get(id) || []), raw.punchedAt]); }
    const assignmentByEmployee = new Map<string, typeof assignments[number]>();
    for (const assignment of assignments) if (!assignmentByEmployee.has(assignment.employeeId)) assignmentByEmployee.set(assignment.employeeId, assignment);
    const recordByEmployee = new Map(existingRows.map((r) => [r.employeeId, r]));
    const overrideByEmployee = new Map(overrides.map((r) => [r.employeeId, r.values as Record<string, unknown>]));
    const rows = await Promise.all(employees.map(async (employee) => {
      const assignment = assignmentByEmployee.get(employee.id);
      const startText = assignment?.shiftStart ?? employee.shiftStart;
      const endText = assignment?.shiftEnd ?? employee.shiftEnd;
      const vacation = assignment?.vacationDays ?? employee.vacationDays;
      const startMin = minutes(startText); const endMin = minutes(endText);
      const overnight = endMin <= startMin;
      const timezone = branch?.timezone || 'Africa/Cairo';
      const shiftStart = localShiftInstant(day, startMin, timezone);
      const shiftEnd = localShiftInstant(day, endMin + (overnight ? 1440 : 0), timezone);
      const isDayOff = vacation.includes(weekday(day));
      const existing = recordByEmployee.get(employee.id);
      const rule = { ...globalRules, ...(overrideByEmployee.get(employee.id) || {}) } as Record<string, unknown>;
      const allowedEarly = toMinutes(Number(rule.minimumCheckInEarly), rule.minimumCheckInUnit);
      const duplicateWindowMinutes = toMinutes(Number(rule.duplicatePunchWindow), rule.duplicatePunchWindowUnit);
      const valid = (punchByEmployee.get(employee.id) || []).filter((p) => p >= new Date(shiftStart.getTime() - allowedEarly * 60_000) && p <= new Date(shiftEnd.getTime() + 12 * 60 * 60_000));
      const distinctPunches = deduplicatePunches(valid, duplicateWindowMinutes);
      const punchIn = existing?.punchIn ?? distinctPunches[0] ?? null;
      const punchOut = existing?.punchOut ?? (distinctPunches.length > 1 ? distinctPunches[distinctPunches.length - 1] : null);
      const result = classifyAttendance({
        shiftStart, shiftEnd, punchIn, punchOut, leaveKind: existing?.leaveKind,
        dayOff: Boolean(holiday || isDayOff),
        graceMinutes: toMinutes(Number(rule.latenessGrace), rule.latenessGraceUnit),
        absenceAfterMinutes: toMinutes(Number(rule.absenceAfter), rule.absenceAfterUnit),
        earlyDepartureThresholdMinutes: rule.earlyDepartureThreshold == null ? null : toMinutes(Number(rule.earlyDepartureThreshold), rule.earlyDepartureThresholdUnit),
        minimumCheckInEarlyMinutes: allowedEarly,
        cutoffMinutes: toMinutes(Number(rule.cutoff), rule.cutoffUnit),
      });
      return { id: existing?.id, employeeId: employee.id, employeeCode: employee.employeeCode, fullName: employee.fullName, workDate: date, shiftStart, shiftEnd, punchIn, punchOut, ...result, status: existing?.closed ? existing.status : result.status, reason: holiday?.name || (isDayOff ? 'scheduled_day_off' : null), closed: existing?.closed ?? false };
    }));
    const persistable = rows.filter((r) => !r.closed);
    await Promise.all(persistable.map((r) => prisma.attendanceRecord.upsert({
      where: { employeeId_workDate: { employeeId: r.employeeId, workDate: day } },
      create: { employeeId: r.employeeId, workDate: day, shiftStart: r.shiftStart, shiftEnd: r.shiftEnd, punchIn: r.punchIn, punchOut: r.punchOut, status: r.status, earlyMinutes: r.earlyMinutes, lateMinutes: r.lateMinutes, earlyOutMinutes: r.earlyOutMinutes, overtimeMinutes: r.overtimeMinutes },
      update: { shiftStart: r.shiftStart, shiftEnd: r.shiftEnd, punchIn: r.punchIn, punchOut: r.punchOut, status: r.status, earlyMinutes: r.earlyMinutes, lateMinutes: r.lateMinutes, earlyOutMinutes: r.earlyOutMinutes, overtimeMinutes: r.overtimeMinutes },
    })));
    const filtered = rows.filter((r) => !status || r.status === status);
    return { date, total: filtered.length, records: filtered };
  });

  app.post('/attendance/corrections', async (request, reply) => {
    const body = request.body as { employeeId?: string; date?: string; punchIn?: string | null; punchOut?: string | null; reason?: string };
    const reason = body.reason?.trim();
    if (!body.employeeId || !body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !reason) return reply.code(400).send({ error: 'employeeId, date and a correction reason are required.' });
    const employee = await prisma.employee.findUnique({ where: { id: body.employeeId } });
    if (!employee) return reply.code(404).send({ error: 'Employee not found.' });
    const date = dayStart(body.date);
    const parse = (value?: string | null) => value == null ? null : new Date(value);
    const punchIn = parse(body.punchIn); const punchOut = parse(body.punchOut);
    if ((punchIn && Number.isNaN(punchIn.getTime())) || (punchOut && Number.isNaN(punchOut.getTime()))) return reply.code(400).send({ error: 'Punch values must be valid ISO date times or null.' });
    const previous = await prisma.attendanceRecord.findUnique({ where: { employeeId_workDate: { employeeId: employee.id, workDate: date } } });
    if (previous?.closed) return reply.code(409).send({ error: 'This attendance day is locked by a closed payroll period.' });
    const created = await prisma.$transaction(async (tx) => {
      const record = await tx.attendanceRecord.upsert({
        where: { employeeId_workDate: { employeeId: employee.id, workDate: date } },
        create: { employeeId: employee.id, workDate: date, shiftStart: null, shiftEnd: null, punchIn, punchOut, status: 'incomplete' },
        update: { punchIn, punchOut },
      });
      await tx.attendanceAudit.create({ data: { employeeId: employee.id, workDate: date, action: 'manual_correction', reason, oldValue: previous ? { punchIn: previous.punchIn?.toISOString() ?? null, punchOut: previous.punchOut?.toISOString() ?? null } : undefined, newValue: { punchIn: punchIn?.toISOString() ?? null, punchOut: punchOut?.toISOString() ?? null }, actorId: (request as any).user?.id } });
      return record;
    });
    return reply.code(200).send(created);
  });

  app.post('/attendance/leave', async (request, reply) => {
    const body = request.body as { employeeId?: string; from?: string; to?: string; kind?: string; reason?: string; absenceNotified?: boolean };
    const reason = body.reason?.trim();
    if (!body.employeeId || !body.from || !body.to || !reason || !/^(annual|sick|unpaid|other)$/.test(body.kind || '') || !/^\d{4}-\d{2}-\d{2}$/.test(body.from) || !/^\d{4}-\d{2}-\d{2}$/.test(body.to) || body.from > body.to) return reply.code(400).send({ error: 'employeeId, valid date range, leave kind and reason are required.' });
    const employee = await prisma.employee.findUnique({ where: { id: body.employeeId }, select: { id: true } });
    if (!employee) return reply.code(404).send({ error: 'Employee not found.' });
    const start = dayStart(body.from); const end = dayStart(body.to);
    if ((end.getTime() - start.getTime()) / 86_400_000 > 365) return reply.code(400).send({ error: 'Leave ranges are limited to one year.' });
    const days: Date[] = []; for (let date = start; date <= end; date = plusDays(date, 1)) days.push(date);
    const previous = await prisma.attendanceRecord.findMany({ where: { employeeId: employee.id, workDate: { in: days } } });
    if (previous.some((record) => record.closed)) return reply.code(409).send({ error: 'One or more dates are locked by a closed payroll period.' });
    const oldByDate = new Map(previous.map((record) => [record.workDate.toISOString().slice(0, 10), record]));
    await prisma.$transaction(async (tx) => {
      for (const date of days) {
        const old = oldByDate.get(date.toISOString().slice(0, 10));
        await tx.attendanceRecord.upsert({
          where: { employeeId_workDate: { employeeId: employee.id, workDate: date } },
          create: { employeeId: employee.id, workDate: date, status: 'leave', leaveKind: body.kind, absenceNotified: body.absenceNotified ?? true },
          update: { status: 'leave', leaveKind: body.kind, absenceNotified: body.absenceNotified ?? true },
        });
        await tx.attendanceAudit.create({ data: { employeeId: employee.id, workDate: date, action: 'approve_leave', reason, oldValue: old ? { status: old.status, leaveKind: old.leaveKind } : undefined, newValue: { status: 'leave', leaveKind: body.kind, absenceNotified: body.absenceNotified ?? true }, actorId: (request as any).user?.id } });
      }
    });
    return { approvedDays: days.length };
  });

  app.get('/attendance/holidays', async (request, reply) => {
    const { from, to } = request.query as { from?: string; to?: string };
    if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return reply.code(400).send({ error: 'Provide valid from and to dates.' });
    return prisma.publicHoliday.findMany({ where: { date: { gte: dayStart(from), lte: dayStart(to) } }, orderBy: { date: 'asc' } });
  });
  app.post('/attendance/holidays', async (request, reply) => {
    const body = request.body as { date?: string; name?: string };
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !body.name?.trim()) return reply.code(400).send({ error: 'A valid holiday date and name are required.' });
    return reply.code(201).send(await prisma.publicHoliday.create({ data: { date: dayStart(body.date), name: body.name.trim() } }));
  });
}
