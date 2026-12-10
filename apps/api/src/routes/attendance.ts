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
    const rawPunches = await prisma.rawPunch.findMany({ where: { voidedAt: null, punchedAt: { gte: plusDays(day, -1), lt: plusDays(next, 1) }, OR: [{ employeeId: { in: employeeIds } }, ...pins.map((p) => ({ deviceId: p.deviceId, pin: p.pin }))] }, orderBy: { punchedAt: 'asc' } });
    const creatorIds = [...new Set(rawPunches.map((row) => row.createdById).filter((id): id is string => Boolean(id)))];
    const creators = creatorIds.length ? await prisma.user.findMany({ where: { id: { in: creatorIds } }, select: { id: true, fullName: true, username: true } }) : [];
    const creatorById = new Map(creators.map((creator) => [creator.id, creator.fullName || creator.username]));
    const pinEmployee = new Map(pins.map((p) => [`${p.deviceId}:${p.pin}`, p.employeeId]));
    const linkedDevicePunches = new Set(rawPunches.filter((row) => row.confirmedByPunchId).map((row) => row.confirmedByPunchId!));
    const punchByEmployee = new Map<string, Date[]>();
    for (const raw of rawPunches) { if (linkedDevicePunches.has(raw.id)) continue; const id = raw.employeeId || pinEmployee.get(`${raw.deviceId}:${raw.pin}`); if (id) punchByEmployee.set(id, [...(punchByEmployee.get(id) || []), raw.punchedAt]); }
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
      const punchIn = distinctPunches.length ? distinctPunches[0] : existing?.punchIn ?? null;
      const punchOut = distinctPunches.length > 1 ? distinctPunches[distinctPunches.length - 1] : existing?.punchOut ?? null;
      const result = classifyAttendance({
        shiftStart, shiftEnd, punchIn, punchOut, leaveKind: existing?.leaveKind,
        dayOff: Boolean(holiday || isDayOff),
        graceMinutes: toMinutes(Number(rule.latenessGrace), rule.latenessGraceUnit),
        absenceAfterMinutes: toMinutes(Number(rule.absenceAfter), rule.absenceAfterUnit),
        earlyDepartureThresholdMinutes: rule.earlyDepartureThreshold == null ? null : toMinutes(Number(rule.earlyDepartureThreshold), rule.earlyDepartureThresholdUnit),
        minimumCheckInEarlyMinutes: allowedEarly,
        cutoffMinutes: toMinutes(Number(rule.cutoff), rule.cutoffUnit),
      });
      const sourceRows = rawPunches.filter((raw) => !linkedDevicePunches.has(raw.id) && (raw.employeeId || pinEmployee.get(`${raw.deviceId}:${raw.pin}`)) === employee.id);
      const manualDayOff = existing?.status === 'day_off' && !sourceRows.length;
      return { id: existing?.id, employeeId: employee.id, employeeCode: employee.employeeCode, fullName: employee.fullName, workDate: date, shiftStart, shiftEnd, punchIn, punchOut, punches: sourceRows.map(({ id, punchedAt, source, reason, note, createdById, confirmedByDeviceId }) => ({ id, punchedAt, source, reason, note, createdById, createdByName: createdById ? creatorById.get(createdById) || null : null, confirmedByDeviceId })), ...result, status: existing?.closed ? existing.status : manualDayOff ? 'day_off' : result.status, absenceNotified: existing?.absenceNotified ?? false, reason: holiday?.name || (isDayOff ? 'scheduled_day_off' : null), closed: existing?.closed ?? false };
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

  const locked = async (employeeId: string, date: Date) => {
    const [record, period] = await Promise.all([
      prisma.attendanceRecord.findUnique({ where: { employeeId_workDate: { employeeId, workDate: date } }, select: { closed: true } }),
      prisma.payrollPeriod.findFirst({ where: { status: 'closed', startsOn: { lte: date }, endsOn: { gte: date } }, select: { id: true } }),
    ]);
    return Boolean(record?.closed || period);
  };
  const localDate = async (instant: Date) => {
    const branch = await prisma.branch.findFirst({ where: { code: 'DEFAULT' }, select: { timezone: true } });
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: branch?.timezone || 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return dayStart(`${values.year}-${values.month}-${values.day}`);
  };
  const punchLocked = async (employeeId: string, punchedAt: Date, requestedDate: Date) =>
    await locked(employeeId, requestedDate) || await locked(employeeId, await localDate(punchedAt));
  const actor = (request: any) => request.user?.id ?? null;
  const reasons = new Set(['device_down', 'forgot_to_punch', 'fingerprint_not_read', 'field_work', 'other']);
  const windowMinutes = async () => {
    const rules = await readGlobalRules();
    return toMinutes(Number(rules.duplicatePunchWindow), rules.duplicatePunchWindowUnit);
  };
  async function recomputeEmployeeDay(employeeId: string, date: Date) {
    const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee) return;
    const existing = await prisma.attendanceRecord.findUnique({ where: { employeeId_workDate: { employeeId, workDate: date } } });
    if (existing?.closed || await locked(employeeId, date)) return;
    const [assignment, pins, rules, branch, holiday] = await Promise.all([
      prisma.shiftAssignment.findFirst({ where: { employeeId, effectiveFrom: { lte: date }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: date } }] }, orderBy: { effectiveFrom: 'desc' } }),
      prisma.devicePin.findMany({ where: { employeeId }, select: { deviceId: true, pin: true } }),
      readGlobalRules(),
      prisma.branch.findFirst({ where: { code: 'DEFAULT' }, select: { timezone: true } }),
      prisma.publicHoliday.findUnique({ where: { date } }),
    ]);
    const startText = assignment?.shiftStart ?? employee.shiftStart; const endText = assignment?.shiftEnd ?? employee.shiftEnd;
    const startMin = minutes(startText); const endMin = minutes(endText); const overnight = endMin <= startMin; const timezone = branch?.timezone || 'Africa/Cairo';
    const shiftStart = localShiftInstant(date, startMin, timezone); const shiftEnd = localShiftInstant(date, endMin + (overnight ? 1440 : 0), timezone);
    const records = await prisma.rawPunch.findMany({ where: { voidedAt: null, punchedAt: { gte: plusDays(date, -1), lt: plusDays(date, 2) }, OR: [{ employeeId }, ...pins.map((p) => ({ deviceId: p.deviceId, pin: p.pin }))] }, orderBy: { punchedAt: 'asc' }, select: { id: true, employeeId: true, deviceId: true, pin: true, punchedAt: true, confirmedByPunchId: true } });
    const mappedIds = new Set(pins.map((pin) => `${pin.deviceId}:${pin.pin}`));
    const linkedDevicePunches = new Set(records.filter((row) => row.confirmedByPunchId).map((row) => row.confirmedByPunchId!));
    const punches = records.filter((row) => !linkedDevicePunches.has(row.id) && (row.employeeId === employeeId || mappedIds.has(`${row.deviceId}:${row.pin}`))).map((row) => row.punchedAt);
    const rule = rules as unknown as Record<string, unknown>; const allowedEarly = toMinutes(Number(rule.minimumCheckInEarly), rule.minimumCheckInUnit);
    const from = new Date(shiftStart.getTime() - allowedEarly * 60_000); const to = new Date(shiftEnd.getTime() + 12 * 60 * 60_000);
    const valid = punches.filter((punch) => punch >= from && punch <= to); const distinct = deduplicatePunches(valid, toMinutes(Number(rule.duplicatePunchWindow), rule.duplicatePunchWindowUnit));
    const result = classifyAttendance({ shiftStart, shiftEnd, punchIn: distinct[0] ?? null, punchOut: distinct.length > 1 ? distinct[distinct.length - 1] : null, leaveKind: existing?.leaveKind, dayOff: Boolean(holiday || (assignment?.vacationDays ?? employee.vacationDays).includes(weekday(date))), graceMinutes: toMinutes(Number(rule.latenessGrace), rule.latenessGraceUnit), absenceAfterMinutes: toMinutes(Number(rule.absenceAfter), rule.absenceAfterUnit), earlyDepartureThresholdMinutes: rule.earlyDepartureThreshold == null ? null : toMinutes(Number(rule.earlyDepartureThreshold), rule.earlyDepartureThresholdUnit), minimumCheckInEarlyMinutes: allowedEarly, cutoffMinutes: toMinutes(Number(rule.cutoff), rule.cutoffUnit) });
    const status = existing?.status === 'day_off' && distinct.length === 0 ? 'day_off' : result.status;
    await prisma.attendanceRecord.upsert({ where: { employeeId_workDate: { employeeId, workDate: date } }, create: { employeeId, workDate: date, shiftStart, shiftEnd, punchIn: distinct[0] ?? null, punchOut: distinct.length > 1 ? distinct[distinct.length - 1] : null, status, earlyMinutes: result.earlyMinutes, lateMinutes: result.lateMinutes, earlyOutMinutes: result.earlyOutMinutes, overtimeMinutes: result.overtimeMinutes }, update: { shiftStart, shiftEnd, punchIn: distinct[0] ?? null, punchOut: distinct.length > 1 ? distinct[distinct.length - 1] : null, status, earlyMinutes: result.earlyMinutes, lateMinutes: result.lateMinutes, earlyOutMinutes: result.earlyOutMinutes, overtimeMinutes: result.overtimeMinutes } });
  }
  async function writeManualPunch(input: { employeeId: string; date: Date; punchedAt: Date; reason: string; note?: string; reference?: string; deviceId?: string; actorId: string | null; supersedesId?: string; type?: string }) {
    const employee = await prisma.employee.findUnique({ where: { id: input.employeeId } });
    if (!employee || employee.status !== 'active') throw new Error('EMPLOYEE_NOT_ACTIVE');
    if (input.punchedAt.getTime() > Date.now()) throw new Error('FUTURE_PUNCH');
    if (await locked(employee.id, input.date) || await locked(employee.id, await localDate(input.punchedAt))) throw new Error('DAY_LOCKED');
    if (input.deviceId && !await prisma.device.findUnique({ where: { id: input.deviceId }, select: { id: true } })) throw new Error('DEVICE_NOT_FOUND');
    const pins = await prisma.devicePin.findMany({ where: { employeeId: employee.id }, select: { deviceId: true, pin: true } });
    const old = input.supersedesId ? await prisma.rawPunch.findFirst({ where: { id: input.supersedesId, employeeId: employee.id, source: 'manual', voidedAt: null } }) : null;
    if (input.supersedesId && !old) throw new Error('PUNCH_NOT_FOUND');
    const duplicateWhere = { voidedAt: null, punchedAt: input.punchedAt, ...(old ? { id: { not: old.id } } : {}), OR: [{ employeeId: employee.id }, ...pins.map((p) => ({ deviceId: p.deviceId, pin: p.pin }))] };
    if (await prisma.rawPunch.findFirst({ where: duplicateWhere, select: { id: true } })) throw new Error('EXACT_DUPLICATE');
    const row = await prisma.$transaction(async (tx) => {
      if (old) await tx.rawPunch.update({ where: { id: old.id }, data: { voidedAt: new Date(), voidedById: input.actorId, voidReason: input.reason } });
      const created = await tx.rawPunch.create({ data: { employeeId: employee.id, deviceId: input.deviceId ?? null, pin: String(employee.deviceUserId ?? employee.employeeCode), punchedAt: input.punchedAt, source: 'manual', reason: input.reason, note: input.note?.trim() || null, reference: input.reference?.trim() || null, createdById: input.actorId, supersedesId: old?.id ?? null, statusRaw: input.type || 'auto', verifyRaw: 'manual' } });
      await tx.punchAudit.create({ data: { punchId: created.id, employeeId: employee.id, workDate: input.date, action: old ? 'edited' : 'created', reason: input.reason, oldValue: old ? { punchedAt: old.punchedAt.toISOString(), note: old.note } : undefined, newValue: { punchedAt: created.punchedAt.toISOString(), source: 'manual', note: created.note, reference: created.reference }, actorId: input.actorId } });
      return created;
    });
    const windowMs = (await windowMinutes()) * 60_000;
    if (windowMs > 0 && pins.length) {
      const devices = await prisma.rawPunch.findMany({ where: { OR: pins.map((pin) => ({ deviceId: pin.deviceId, pin: pin.pin })), source: { in: ['device', 'simulator'] }, voidedAt: null, punchedAt: { gte: new Date(row.punchedAt.getTime() - windowMs), lte: new Date(row.punchedAt.getTime() + windowMs) } }, select: { id: true, deviceId: true, punchedAt: true } });
      const match = devices.find((candidate) => Math.abs(candidate.punchedAt.getTime() - row.punchedAt.getTime()) <= windowMs);
      if (match) await prisma.rawPunch.update({ where: { id: row.id }, data: { confirmedByDeviceId: match.deviceId, confirmedByPunchId: match.id, conflictResolution: 'auto_confirmed' } });
    }
    await recomputeEmployeeDay(employee.id, input.date);
    return row;
  }

  app.post('/attendance/punches', async (request, reply) => {
    const body = request.body as { employeeId?: string; date?: string; punchedAt?: string; reason?: string; note?: string; reference?: string; deviceId?: string; type?: string };
    if (!body.employeeId || !body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !body.punchedAt || !body.reason || !reasons.has(body.reason)) return reply.code(400).send({ error: 'Select an employee, date, punch time and a valid reason.' });
    const punchedAt = new Date(body.punchedAt); const date = dayStart(body.date);
    if (Number.isNaN(punchedAt.getTime())) return reply.code(400).send({ error: 'Punch time must be a valid ISO timestamp.' });
    if (body.type && !['check_in', 'check_out', 'auto'].includes(body.type)) return reply.code(400).send({ error: 'type must be check_in, check_out or auto.' });
    try { return reply.code(201).send(await writeManualPunch({ employeeId: body.employeeId, date, punchedAt, reason: body.reason, note: body.note, reference: body.reference, deviceId: body.deviceId, actorId: actor(request), type: body.type })); }
    catch (error) { const message = error instanceof Error ? error.message : ''; const codes: Record<string, [number, string]> = { EMPLOYEE_NOT_ACTIVE: [400, 'Employee is not active.'], FUTURE_PUNCH: [400, 'Future punches are not allowed.'], DAY_LOCKED: [409, 'This payroll date is closed. Reopen the period before changing attendance.'], DEVICE_NOT_FOUND: [404, 'Related device was not found.'], EXACT_DUPLICATE: [409, 'An active punch already exists at this exact time.'], PUNCH_NOT_FOUND: [404, 'Manual punch was not found.'] }; const known = codes[message]; if (!known) throw error; return reply.code(known[0]).send({ error: known[1] }); }
  });

  app.post('/attendance/punches/:id/edit', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { punchedAt?: string; date?: string; reason?: string; note?: string; reference?: string; type?: string };
    const old = await prisma.rawPunch.findUnique({ where: { id } });
    if (!old || old.source !== 'manual' || old.voidedAt) return reply.code(404).send({ error: 'Active manual punch was not found.' });
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !body.punchedAt || !body.reason || !reasons.has(body.reason)) return reply.code(400).send({ error: 'Enter a valid punch date, time and reason.' });
    const punchedAt = new Date(body.punchedAt);
    if (Number.isNaN(punchedAt.getTime())) return reply.code(400).send({ error: 'Punch time must be a valid ISO timestamp.' });
    if (await punchLocked(old.employeeId!, old.punchedAt, dayStart(body.date))) return reply.code(409).send({ error: 'The original or replacement date is closed.' });
    try {
      const replacement = await writeManualPunch({ employeeId: old.employeeId!, date: dayStart(body.date), punchedAt, reason: body.reason, note: body.note, reference: body.reference, deviceId: old.deviceId ?? undefined, actorId: actor(request), supersedesId: old.id, type: body.type || old.statusRaw || 'auto' });
      const oldWorkDate = await localDate(old.punchedAt);
      if (oldWorkDate.getTime() !== dayStart(body.date).getTime()) await recomputeEmployeeDay(old.employeeId!, oldWorkDate);
      return reply.send(replacement);
    }
    catch (error) { const message = error instanceof Error ? error.message : ''; if (message === 'DAY_LOCKED') return reply.code(409).send({ error: 'This payroll date is closed.' }); if (message === 'EXACT_DUPLICATE') return reply.code(409).send({ error: 'An active punch already exists at this exact time.' }); if (message === 'FUTURE_PUNCH') return reply.code(400).send({ error: 'Future punches are not allowed.' }); throw error; }
  });

  app.post('/attendance/punches/:id/void', async (request, reply) => {
    const { id } = request.params as { id: string }; const body = request.body as { reason?: string; date?: string };
    const row = await prisma.rawPunch.findUnique({ where: { id } });
    if (!row || row.source !== 'manual' || row.voidedAt) return reply.code(404).send({ error: 'Active manual punch was not found.' });
    const date = body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? dayStart(body.date) : new Date(Date.UTC(row.punchedAt.getUTCFullYear(), row.punchedAt.getUTCMonth(), row.punchedAt.getUTCDate()));
    const reason = body.reason?.trim(); if (!reason) return reply.code(400).send({ error: 'A void reason is required.' });
    if (await punchLocked(row.employeeId!, row.punchedAt, date)) return reply.code(409).send({ error: 'This payroll date is closed.' });
    await prisma.$transaction(async (tx) => {
      await tx.rawPunch.update({ where: { id }, data: { voidedAt: new Date(), voidedById: actor(request), voidReason: reason } });
      await tx.punchAudit.create({ data: { punchId: id, employeeId: row.employeeId!, workDate: date, action: 'voided', reason, oldValue: { punchedAt: row.punchedAt.toISOString(), source: row.source }, actorId: actor(request) } });
    });
    await recomputeEmployeeDay(row.employeeId!, date);
    return { voided: true };
  });

  app.get('/attendance/audit', async (request, reply) => {
    const { employeeId, date } = request.query as { employeeId?: string; date?: string };
    if (!employeeId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return reply.code(400).send({ error: 'Provide employeeId and date=YYYY-MM-DD.' });
    const workDate = dayStart(date);
    const [punches, corrections] = await Promise.all([
      prisma.punchAudit.findMany({ where: { employeeId, workDate }, orderBy: { createdAt: 'desc' } }),
      prisma.attendanceAudit.findMany({ where: { employeeId, workDate }, orderBy: { createdAt: 'desc' } }),
    ]);
    const actorIds = [...new Set([...punches, ...corrections].map((row) => row.actorId).filter((id): id is string => Boolean(id)))];
    const actors = actorIds.length ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, fullName: true, username: true } }) : [];
    const actorById = new Map(actors.map((user) => [user.id, user.fullName || user.username]));
    return { punches: punches.map((row) => ({ ...row, actorName: row.actorId ? actorById.get(row.actorId) || null : null })), corrections: corrections.map((row) => ({ ...row, actorName: row.actorId ? actorById.get(row.actorId) || null : null })) };
  });

  app.get('/attendance/conflicts', async (request, reply) => {
    const { date } = request.query as { date?: string };
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return reply.code(400).send({ error: 'Provide date=YYYY-MM-DD.' });
    const day = dayStart(date); const next = plusDays(day, 1); const windowMs = (await windowMinutes()) * 60_000;
    const manual = await prisma.rawPunch.findMany({ where: { source: 'manual', voidedAt: null, conflictResolution: null, punchedAt: { gte: plusDays(day, -1), lt: plusDays(next, 1) }, employeeId: { not: null } }, include: { employee: { select: { id: true, employeeCode: true, fullName: true } } }, orderBy: { punchedAt: 'asc' } });
    const employeeIds = [...new Set(manual.map((row) => row.employeeId!).filter(Boolean))];
    const [pins, devices] = await Promise.all([
      prisma.devicePin.findMany({ where: { employeeId: { in: employeeIds } }, select: { employeeId: true, deviceId: true, pin: true } }),
      prisma.rawPunch.findMany({ where: { source: { in: ['device', 'simulator'] }, voidedAt: null, punchedAt: { gte: plusDays(day, -1), lt: plusDays(next, 1) } }, include: { device: { select: { serialNumber: true, isSimulator: true } } }, orderBy: { punchedAt: 'asc' } }),
    ]);
    const pinOwner = new Map(pins.map((pin) => [`${pin.deviceId}:${pin.pin}`, pin.employeeId]));
    return manual.flatMap((manualRow) => {
      const candidates = devices.map((device) => ({ device, employeeId: pinOwner.get(`${device.deviceId}:${device.pin}`) })).filter((item) => item.employeeId === manualRow.employeeId && Math.abs(item.device.punchedAt.getTime() - manualRow.punchedAt.getTime()) > windowMs);
      if (!candidates.length) return [];
      const closest = candidates.sort((a, b) => Math.abs(a.device.punchedAt.getTime() - manualRow.punchedAt.getTime()) - Math.abs(b.device.punchedAt.getTime() - manualRow.punchedAt.getTime()))[0];
      return [{ manualPunch: manualRow, devicePunch: closest.device, differenceMinutes: Math.round(Math.abs(closest.device.punchedAt.getTime() - manualRow.punchedAt.getTime()) / 60_000), employee: manualRow.employee }];
    });
  });

  app.post('/attendance/conflicts/:manualPunchId/resolve', async (request, reply) => {
    const { manualPunchId } = request.params as { manualPunchId: string };
    const body = request.body as { devicePunchId?: string; decision?: string; date?: string; reason?: string };
    if (!body.devicePunchId || !['use_manual', 'use_device', 'keep_both'].includes(body.decision || '') || !body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !body.reason?.trim()) return reply.code(400).send({ error: 'Choose how to resolve the pair and provide a reason.' });
    const manual = await prisma.rawPunch.findUnique({ where: { id: manualPunchId } }); const device = await prisma.rawPunch.findUnique({ where: { id: body.devicePunchId } });
    if (!manual || manual.source !== 'manual' || manual.voidedAt || !device || !['device', 'simulator'].includes(device.source) || device.voidedAt) return reply.code(404).send({ error: 'Active manual and device punches were not found.' });
    const mapping = await prisma.devicePin.findFirst({ where: { deviceId: device.deviceId!, pin: device.pin }, select: { employeeId: true } });
    if (manual.employeeId !== mapping?.employeeId) return reply.code(400).send({ error: 'The selected punches belong to different employees.' });
    const date = dayStart(body.date); if (await locked(manual.employeeId!, date)) return reply.code(409).send({ error: 'This payroll date is closed.' });
    const decision = body.decision!; const reason = body.reason.trim(); const actorId = actor(request);
    await prisma.$transaction(async (tx) => {
      await tx.rawPunch.update({ where: { id: manual.id }, data: { conflictResolution: decision === 'use_manual' ? 'manual' : decision === 'use_device' ? 'device' : 'both', ...(decision === 'use_manual' ? { confirmedByDeviceId: device.deviceId, confirmedByPunchId: device.id } : {}), ...(decision === 'use_device' ? { voidedAt: new Date(), voidedById: actorId, voidReason: reason } : {}) } });
      await tx.punchAudit.create({ data: { punchId: manual.id, employeeId: manual.employeeId!, workDate: date, action: 'conflict_resolution', reason, oldValue: { manualAt: manual.punchedAt.toISOString(), deviceAt: device.punchedAt.toISOString() }, newValue: { decision, devicePunchId: device.id }, actorId } });
    });
    await recomputeEmployeeDay(manual.employeeId!, date);
    return { resolved: true, decision };
  });

  app.post('/attendance/fill-from-shift', async (request, reply) => {
    const body = request.body as { employeeIds?: string[]; date?: string; reason?: string };
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !body.reason || !reasons.has(body.reason) || !Array.isArray(body.employeeIds) || !body.employeeIds.length || body.employeeIds.length > 500) return reply.code(400).send({ error: 'Select a date, one or more employees, and a valid reason.' });
    const day = dayStart(body.date); const employees = await prisma.employee.findMany({ where: { id: { in: body.employeeIds }, status: 'active' } });
    const timezone = (await prisma.branch.findFirst({ where: { code: 'DEFAULT' }, select: { timezone: true } }))?.timezone || 'Africa/Cairo';
    const rows: unknown[] = []; const errors: Array<{ employeeId: string; error: string }> = [];
    for (const employee of employees) {
      const assignment = await prisma.shiftAssignment.findFirst({ where: { employeeId: employee.id, effectiveFrom: { lte: day }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: day } }] }, orderBy: { effectiveFrom: 'desc' } });
      const startMin = minutes(assignment?.shiftStart ?? employee.shiftStart); const endMin = minutes(assignment?.shiftEnd ?? employee.shiftEnd); const overnight = endMin <= startMin;
      const start = localShiftInstant(day, startMin, timezone); const end = localShiftInstant(day, endMin + (overnight ? 1440 : 0), timezone);
      for (const punchedAt of [start, end]) try { rows.push(await writeManualPunch({ employeeId: employee.id, date: day, punchedAt, reason: body.reason, actorId: actor(request) })); } catch (error) { errors.push({ employeeId: employee.id, error: error instanceof Error ? error.message : 'Unknown error' }); }
    }
    return reply.send({ created: rows.length, errors });
  });

  app.post('/attendance/bulk', async (request, reply) => {
    const body = request.body as { reason?: string; rows?: Array<{ employeeId?: string; date?: string; punchedAt?: string; note?: string }> };
    if (!body.reason || !reasons.has(body.reason) || !Array.isArray(body.rows) || !body.rows.length || body.rows.length > 5000) return reply.code(400).send({ error: 'Provide rows (maximum 5,000) and a valid batch reason.' });
    const created: unknown[] = []; const errors: Array<{ row: number; error: string }> = [];
    for (const [index, row] of body.rows.entries()) {
      if (!row.employeeId || !row.date || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !row.punchedAt) { errors.push({ row: index + 1, error: 'Employee, date and punch time are required.' }); continue; }
      const punchedAt = new Date(row.punchedAt); if (Number.isNaN(punchedAt.getTime())) { errors.push({ row: index + 1, error: 'Invalid punch timestamp.' }); continue; }
      try { created.push(await writeManualPunch({ employeeId: row.employeeId, date: dayStart(row.date), punchedAt, reason: body.reason, note: row.note, actorId: actor(request) })); }
      catch (error) { errors.push({ row: index + 1, error: error instanceof Error ? error.message : 'Save failed.' }); }
    }
    return reply.send({ created: created.length, errors });
  });

  app.post('/attendance/status', async (request, reply) => {
    const body = request.body as { employeeIds?: string[]; date?: string; status?: string; absenceNotified?: boolean; reason?: string };
    if (!Array.isArray(body.employeeIds) || !body.employeeIds.length || !body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !['absent', 'leave', 'day_off'].includes(body.status || '') || !body.reason?.trim()) return reply.code(400).send({ error: 'Choose employees, a date, status and reason.' });
    const date = dayStart(body.date); const employees = await prisma.employee.findMany({ where: { id: { in: body.employeeIds }, status: 'active' } });
    const errors: Array<{ employeeId: string; error: string }> = []; let updated = 0;
    for (const employee of employees) {
      if (await locked(employee.id, date)) { errors.push({ employeeId: employee.id, error: 'DAY_LOCKED' }); continue; }
      const old = await prisma.attendanceRecord.findUnique({ where: { employeeId_workDate: { employeeId: employee.id, workDate: date } } });
      const absenceNotified = body.status === 'absent' ? Boolean(body.absenceNotified) : false;
      await prisma.$transaction(async (tx) => {
        await tx.attendanceRecord.upsert({ where: { employeeId_workDate: { employeeId: employee.id, workDate: date } }, create: { employeeId: employee.id, workDate: date, status: body.status!, absenceNotified, leaveKind: body.status === 'leave' ? 'other' : null }, update: { status: body.status!, absenceNotified, leaveKind: body.status === 'leave' ? 'other' : null } });
        await tx.attendanceAudit.create({ data: { employeeId: employee.id, workDate: date, action: 'manual_status', reason: body.reason!.trim(), oldValue: old ? { status: old.status, absenceNotified: old.absenceNotified } : undefined, newValue: { status: body.status, absenceNotified }, actorId: actor(request) } });
      });
      await recomputeEmployeeDay(employee.id, date);
      updated++;
    }
    return { updated, errors };
  });

  app.delete('/attendance/simulator-data', async (request, reply) => {
    if ((request as any).user?.role !== 'admin') return reply.code(403).send({ error: 'Only an admin can remove simulator data.' });
    if (process.env.SIMULATOR_ENABLED !== 'true') return reply.code(403).send({ error: 'Enable SIMULATOR_ENABLED before using simulator cleanup.' });
    const simulatorRows = await prisma.rawPunch.findMany({ where: { source: 'simulator' }, select: { id: true, employeeId: true, deviceId: true, pin: true, punchedAt: true } });
    const ids = simulatorRows.map((row) => row.id); const count = ids.length;
    const [pins, branch] = await Promise.all([
      prisma.devicePin.findMany({ select: { employeeId: true, deviceId: true, pin: true } }),
      prisma.branch.findFirst({ where: { code: 'DEFAULT' }, select: { timezone: true } }),
    ]);
    const employeeByPin = new Map(pins.map((pin) => [`${pin.deviceId}:${pin.pin}`, pin.employeeId]));
    const timezone = branch?.timezone || 'Africa/Cairo';
    const affected = new Map<string, { employeeId: string; date: Date }>();
    for (const row of simulatorRows) {
      const employeeId = row.employeeId || (row.deviceId ? employeeByPin.get(`${row.deviceId}:${row.pin}`) : null);
      if (!employeeId) continue;
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(row.punchedAt);
      const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
      const date = new Date(`${values.year}-${values.month}-${values.day}T00:00:00.000Z`);
      affected.set(`${employeeId}:${date.toISOString()}`, { employeeId, date });
    }
    await prisma.$transaction(async (tx) => {
      if (ids.length) await tx.rawPunch.updateMany({ where: { confirmedByPunchId: { in: ids } }, data: { confirmedByPunchId: null, confirmedByDeviceId: null, conflictResolution: null } });
      await tx.rawPunch.deleteMany({ where: { source: 'simulator' } });
    });
    for (const item of affected.values()) await recomputeEmployeeDay(item.employeeId, item.date);
    return { deleted: count };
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
    if (await locked(employee.id, date)) return reply.code(409).send({ error: 'This attendance day is locked by a closed payroll period.' });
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
