import { FastifyInstance } from 'fastify';
import prisma from '../prisma';
import { DEFAULT_RULES, readGlobalRules, readRulesForEmployeesAt } from '../services/rules';
import { calculateEmployeePay } from '../services/payroll-math';
import { Prisma } from '../generated-client';

const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const minDate = (s: string) => new Date(`${s}T00:00:00.000Z`);
export function weeklyRate(amount: number, unit: string, workDays: number, hours: number, monthlyFactor = 1) {
  if (unit === 'hour') return amount * hours * workDays;
  if (unit === 'day') return amount * workDays;
  if (unit === 'month') return amount * 12 / 52 * monthlyFactor;
  return amount;
}

export async function calculatePayrollSnapshot(start: Date, end: Date) {
  const [employees, attendance] = await Promise.all([
    prisma.employee.findMany({ where: { status: 'active' }, orderBy: { fullName: 'asc' } }),
    prisma.attendanceRecord.findMany({ where: { workDate: { gte: start, lte: end } }, orderBy: [{ workDate: 'asc' }, { employeeId: 'asc' }] }),
  ]);
  const employeeIds = employees.map((employee) => employee.id);
  const periodDays = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const dailyRules = await Promise.all(Array.from({ length: periodDays }, (_, offset) => {
    const date = new Date(start.getTime() + offset * 86_400_000);
    return readRulesForEmployeesAt(employeeIds, date);
  }));
  const attendanceMap = new Map<string, typeof attendance>();
  for (const day of attendance) attendanceMap.set(day.employeeId, [...(attendanceMap.get(day.employeeId) || []), day]);
  const rows = employees.map((employee) => {
    const days = attendanceMap.get(employee.id) || [];
    let baseAmount = 0;
    const lineMap = new Map<string, { type: string; count: number; quantity: number; unit: string; rule: string; source: string; amount: number; dates: string[] }>();
    for (let offset = 0; offset < periodDays; offset++) {
      const dayDate = new Date(start.getTime() + offset * 86_400_000);
      const { global, overrides: overrideMap } = dailyRules[offset];
      const employeeOverrides = overrideMap.get(employee.id) || {};
      const rules = { ...global, ...employeeOverrides } as Record<string, unknown>;
      const workDays = Number(rules.workDaysPerWeek || DEFAULT_RULES.workDaysPerWeek);
      const hours = Number(rules.hoursPerWorkday || DEFAULT_RULES.hoursPerWorkday);
      const weekly = weeklyRate(employee.rateAmount, employee.rateUnit, workDays, hours, Number(rules.monthlyRateFactor));
      const dayBase = weekly / 7;
      baseAmount += dayBase;
      const dayAttendance = days.filter((attendanceDay) => attendanceDay.workDate.getTime() === dayDate.getTime());
      const math = calculateEmployeePay({ days: dayAttendance, rules, overriddenFields: Object.keys(employeeOverrides), weeklyAmount: weekly, baseAmount: dayBase, workDays, hoursPerDay: hours });
      for (const line of math.lines) {
        const key = `${line.type}:${line.rule}:${line.source}:${line.unit}`;
        const current = lineMap.get(key);
        if (current) { current.count += line.count; current.quantity = round(current.quantity + line.quantity); current.amount = round(current.amount + line.amount); current.dates.push(...line.dates); }
        else lineMap.set(key, { ...line, dates: [...line.dates] });
      }
    }
    const lines = [...lineMap.values()];
    const deductions = round(lines.filter((line) => line.type !== 'overtime' && line.type !== 'early_arrival_bonus').reduce((total, line) => total + line.amount, 0));
    const additions = round(lines.filter((line) => line.type === 'overtime' || line.type === 'early_arrival_bonus').reduce((total, line) => total + line.amount, 0));
    baseAmount = round(baseAmount);
    return { employeeId: employee.id, employeeCode: employee.employeeCode, fullName: employee.fullName, currency: employee.rateCurrency, baseAmount, lines, deductions, additions, netAmount: round(baseAmount - deductions + additions), attendance: days.map((d) => ({ id: d.id, date: d.workDate.toISOString().slice(0, 10), status: d.status, punchIn: d.punchIn?.toISOString() ?? null, punchOut: d.punchOut?.toISOString() ?? null, lateMinutes: d.lateMinutes, earlyOutMinutes: d.earlyOutMinutes, overtimeMinutes: d.overtimeMinutes })) };
  });
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.currency, (totals.get(row.currency) || 0) + row.netAmount);
  return { startsOn: start.toISOString().slice(0, 10), endsOn: end.toISOString().slice(0, 10), employees: rows, employeeCount: rows.length, totalsByCurrency: [...totals].map(([currency, amount]) => ({ currency, amount: round(amount) })) };
}

export async function payrollRoutes(app: FastifyInstance) {
  app.get('/payroll/weekly', async () => {
    const global = await readGlobalRules();
    const employees = await prisma.employee.findMany({ where: { status: 'active' }, orderBy: [{ fullName: 'asc' }] });
    const workDays = Number(global.workDaysPerWeek); const hours = Number(global.hoursPerWorkday);
    const { overrides: overrideMap } = await readRulesForEmployeesAt(employees.map((employee) => employee.id), new Date());
    const rows = employees.map((employee) => ({ id: employee.id, employeeCode: employee.employeeCode, fullName: employee.fullName, department: employee.department, jobTitle: employee.jobTitle, branch: null, rateAmount: employee.rateAmount, rateUnit: employee.rateUnit, rateCurrency: employee.rateCurrency, weeklyAmount: round(weeklyRate(employee.rateAmount, employee.rateUnit, workDays, hours, Number(overrideMap.get(employee.id)?.monthlyRateFactor ?? global.monthlyRateFactor))) }));
    const totals = new Map<string, number>(); for (const row of rows) totals.set(row.rateCurrency, (totals.get(row.rateCurrency) || 0) + row.weeklyAmount);
    return { employees: rows, employeeCount: rows.length, totalsByCurrency: [...totals].map(([currency, amount]) => ({ currency, amount: round(amount) })), assumptions: { hoursPerWorkday: hours, workDaysPerWeek: workDays, weeksPerYear: 52 } };
  });

  app.get('/payroll/periods', async () => prisma.payrollPeriod.findMany({ orderBy: { startsOn: 'desc' }, take: 52 }));
  app.get('/payroll/periods/history', async (request, reply) => {
    const query = request.query as { page?: string; pageSize?: string };
    const page = Math.max(0, Number(query.page || 0) || 0);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize || 20) || 20));
    const [periods, total] = await Promise.all([
      prisma.payrollPeriod.findMany({ orderBy: { startsOn: 'desc' }, skip: page * pageSize, take: pageSize }),
      prisma.payrollPeriod.count(),
    ]);
    reply.header('cache-control', 'no-store');
    return { periods, page, pageSize, total, hasMore: (page + 1) * pageSize < total };
  });
  app.get('/payroll/periods/preview', async (request, reply) => {
    const { startsOn, endsOn } = request.query as { startsOn?: string; endsOn?: string };
    if (!startsOn || !endsOn || !/^\d{4}-\d{2}-\d{2}$/.test(startsOn) || !/^\d{4}-\d{2}-\d{2}$/.test(endsOn) || startsOn > endsOn) return reply.code(400).send({ error: 'Provide a valid startsOn and endsOn date range.' });
    return calculatePayrollSnapshot(minDate(startsOn), minDate(endsOn));
  });
  app.post('/payroll/periods/recalculate', async (request, reply) => {
    const { startsOn, endsOn } = request.body as { startsOn?: string; endsOn?: string };
    if (!startsOn || !endsOn || !/^\d{4}-\d{2}-\d{2}$/.test(startsOn) || !/^\d{4}-\d{2}-\d{2}$/.test(endsOn) || startsOn > endsOn) return reply.code(400).send({ error: 'Provide a valid startsOn and endsOn date range.' });
    const start = minDate(startsOn); const end = minDate(endsOn);
    const existing = await prisma.payrollPeriod.findUnique({ where: { startsOn_endsOn: { startsOn: start, endsOn: end } } });
    if (existing?.status === 'closed') return reply.code(409).send({ error: 'Closed payroll periods cannot be recalculated.' });
    const snapshot = await calculatePayrollSnapshot(start, end);
    const jsonSnapshot = snapshot as unknown as Prisma.InputJsonValue;
    return prisma.payrollPeriod.upsert({ where: { startsOn_endsOn: { startsOn: start, endsOn: end } }, create: { startsOn: start, endsOn: end, snapshot: jsonSnapshot }, update: { snapshot: jsonSnapshot } });
  });
  app.post('/payroll/periods/:id/close', async (request, reply) => {
    const { id } = request.params as { id: string };
    const period = await prisma.payrollPeriod.findUnique({ where: { id } });
    if (!period) return reply.code(404).send({ error: 'Payroll period not found.' });
    if (period.status === 'closed') return period;
    const body = request.body as { confirmSimulatorData?: boolean } | undefined;
    const simulatorPunchCount = await prisma.rawPunch.count({ where: { source: 'simulator', voidedAt: null, punchedAt: { gte: period.startsOn, lte: new Date(period.endsOn.getTime() + 86_399_999) } } });
    if (simulatorPunchCount && !body?.confirmSimulatorData) return reply.code(409).send({ code: 'SIMULATOR_DATA_PRESENT', simulatorPunchCount, error: 'This payroll period includes simulator punches. Confirm explicitly to close it.' });
    return prisma.$transaction(async (tx) => {
      const closed = await tx.payrollPeriod.update({ where: { id }, data: { status: 'closed', closedAt: new Date() } });
      await tx.attendanceRecord.updateMany({ where: { workDate: { gte: period.startsOn, lte: period.endsOn } }, data: { closed: true } });
      return closed;
    });
  });
}
