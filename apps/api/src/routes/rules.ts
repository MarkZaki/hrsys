import { FastifyInstance } from 'fastify';
import { Prisma } from '../generated-client';
import prisma from '../prisma';
import {
  jsonValue, mergeRuleOverrideValues, readActiveEmployeeOverrides, readEffectiveRules,
  readEffectiveRulesAt, readGlobalRules, readGlobalRulesAt, readScheduledEmployeeOverrides,
  ruleDay, validateRulePatch,
} from '../services/rules';

const actorId = (request: any) => request.user?.id as string | undefined;
function effectiveDate(value: unknown) {
  if (value === undefined) return ruleDay(new Date());
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export async function ruleRoutes(app: FastifyInstance) {
  app.get('/rules', async () => {
    const [global, activeMap, scheduledMap, history] = await Promise.all([
      readGlobalRules(),
      readActiveEmployeeOverrides(),
      readScheduledEmployeeOverrides(),
      prisma.ruleChange.findMany({ orderBy: { changedAt: 'desc' }, take: 20 }),
    ]);
    const employeeIds = [...new Set([...activeMap.keys(), ...scheduledMap.keys()])];
    const employees = employeeIds.length
      ? await prisma.employee.findMany({ where: { id: { in: employeeIds } }, select: { id: true, fullName: true, employeeCode: true } })
      : [];
    const employeeById = new Map(employees.map((e) => [e.id, e]));
    const employeesWithOverrides = employeeIds.flatMap((empId) => {
      const employee = employeeById.get(empId);
      if (!employee) return [];
      const activeFields = Object.keys(activeMap.get(empId) || {});
      const scheduled = scheduledMap.get(empId) || [];
      const latestScheduled = scheduled.length > 0 ? scheduled[scheduled.length - 1] : null;
      const scheduledFields = latestScheduled ? Object.keys(latestScheduled.overrides) : [];
      if (activeFields.length === 0 && scheduledFields.length === 0) return [];
      return [{
        ...employee,
        fields: activeFields.length > 0 ? activeFields : scheduledFields,
        scheduledEffectiveFrom: latestScheduled && scheduledFields.length > 0 ? latestScheduled.effectiveFrom : null,
      }];
    });
    const users = await prisma.user.findMany({ where: { id: { in: [...new Set(history.map((item) => item.changedById).filter((id): id is string => Boolean(id)))] } }, select: { id: true, fullName: true, username: true } });
    const actorNames = new Map(users.map((user) => [user.id, user.fullName || user.username]));
    return {
      global,
      overriddenEmployees: employeesWithOverrides.length,
      employeesWithOverrides,
      history: history.map((item) => ({ ...item, effectiveFrom: item.effectiveFrom ? item.effectiveFrom.toISOString().slice(0, 10) : null, changedByName: item.changedById ? actorNames.get(item.changedById) || item.changedById : null })),
    };
  });

  app.put('/rules', async (request, reply) => {
    const body = request.body as { values?: unknown; effectiveFrom?: unknown };
    const appliesOn = effectiveDate(body?.effectiveFrom);
    if (!appliesOn) return reply.code(400).send({ error: 'RULE_EFFECTIVE_DATE_INVALID' });
    const values = body && typeof body === 'object' && body.values !== undefined ? body.values : request.body;
    const parsed = validateRulePatch(values);
    if (parsed.error || !parsed.values) return reply.code(400).send({ error: parsed.error || 'Invalid rules.' });
    if (await prisma.payrollPeriod.findFirst({ where: { status: 'closed', startsOn: { lte: appliesOn }, endsOn: { gte: appliesOn } }, select: { id: true } })) return reply.code(409).send({ error: 'RULE_DATE_IN_CLOSED_PERIOD' });
    const current = await readGlobalRulesAt(appliesOn);
    const next = { ...current, ...parsed.values };
    const changes = Object.entries(parsed.values).filter(([key, value]) => current[key as keyof typeof current] !== value);
    if (changes.length === 0) return { global: current, changed: 0 };
    const userId = actorId(request);
    await prisma.$transaction(async (tx) => {
      await tx.ruleVersion.create({ data: { scopeKey: 'global', scope: 'global', effectiveFrom: appliesOn, values: next as Prisma.InputJsonValue, changedById: userId } });
      if (appliesOn.getTime() <= ruleDay(new Date()).getTime()) await tx.ruleSettings.upsert({ where: { id: 'global' }, update: { values: next as Prisma.InputJsonValue, version: { increment: 1 } }, create: { id: 'global', values: next as Prisma.InputJsonValue } });
      await tx.ruleChange.createMany({ data: changes.map(([field, value]) => ({
        scope: 'global', field, oldValue: jsonValue(current[field as keyof typeof current]),
        newValue: jsonValue(value), changedById: userId, effectiveFrom: appliesOn,
      })) });
    });
    return { global: await readGlobalRules(), changed: changes.length, effectiveFrom: appliesOn.toISOString().slice(0, 10) };
  });

  app.get('/rules/impact', async (request, reply) => {
    const { effectiveFrom, employeeId } = request.query as { effectiveFrom?: string; employeeId?: string };
    const date = effectiveDate(effectiveFrom);
    if (!date) return reply.code(400).send({ error: 'RULE_EFFECTIVE_DATE_INVALID' });
    const [employeesAffected, closedPeriod] = await Promise.all([
      employeeId ? prisma.employee.count({ where: { id: employeeId, status: 'active' } }) : prisma.employee.count({ where: { status: 'active' } }),
      prisma.payrollPeriod.findFirst({ where: { status: 'closed', startsOn: { lte: date }, endsOn: { gte: date } }, select: { id: true, startsOn: true, endsOn: true } }),
    ]);
    return { effectiveFrom: date.toISOString().slice(0, 10), employeesAffected, closedPeriod: closedPeriod ? { startsOn: closedPeriod.startsOn, endsOn: closedPeriod.endsOn } : null };
  });

  app.get('/rules/employees/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { effectiveFrom } = request.query as { effectiveFrom?: string };
    const employee = await prisma.employee.findUnique({ where: { id }, select: { id: true, fullName: true, employeeCode: true } });
    if (!employee) return reply.code(404).send({ error: 'Employee not found.' });
    const asOfDate = effectiveFrom ? effectiveDate(effectiveFrom) : null;
    if (effectiveFrom && !asOfDate) return reply.code(400).send({ error: 'RULE_EFFECTIVE_DATE_INVALID' });
    const [rules, scheduledMap] = await Promise.all([
      asOfDate ? readEffectiveRulesAt(id, asOfDate) : readEffectiveRules(id),
      readScheduledEmployeeOverrides([id]),
    ]);
    return { employee, ...rules, scheduled: scheduledMap.get(id) || [] };
  });

  app.put('/rules/employees/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const employee = await prisma.employee.findUnique({ where: { id }, select: { id: true } });
    if (!employee) return reply.code(404).send({ error: 'Employee not found.' });
    const body = request.body as { overrides?: unknown; effectiveFrom?: unknown };
    const appliesOn = effectiveDate(body?.effectiveFrom);
    if (!appliesOn) return reply.code(400).send({ error: 'RULE_EFFECTIVE_DATE_INVALID' });
    if (await prisma.payrollPeriod.findFirst({ where: { status: 'closed', startsOn: { lte: appliesOn }, endsOn: { gte: appliesOn } }, select: { id: true } })) return reply.code(409).send({ error: 'RULE_DATE_IN_CLOSED_PERIOD' });
    const parsed = validateRulePatch(body?.overrides, true);
    if (parsed.error || !parsed.values) return reply.code(400).send({ error: parsed.error || 'Invalid overrides.' });
    const effectiveBefore = await readEffectiveRulesAt(id, appliesOn);
    const previous = effectiveBefore.overrides as Record<string, unknown>;
    const { values: next, changes } = mergeRuleOverrideValues(previous, parsed.values);
    if (changes.length > 0) {
      await prisma.$transaction(async (tx) => {
        await tx.ruleVersion.create({ data: { scopeKey: `employee:${id}`, scope: 'employee', employeeId: id, effectiveFrom: appliesOn, values: next as Prisma.InputJsonValue, changedById: actorId(request) } });
        if (appliesOn.getTime() <= ruleDay(new Date()).getTime()) await tx.employeeRuleOverride.upsert({ where: { employeeId: id }, update: { values: next as Prisma.InputJsonValue }, create: { employeeId: id, values: next as Prisma.InputJsonValue } });
        await tx.ruleChange.createMany({ data: changes.map(([field, value]) => ({
          scope: 'employee', employeeId: id, field,
          oldValue: previous[field] === undefined ? null : jsonValue(previous[field]),
          newValue: value === null ? null : jsonValue(value), changedById: actorId(request), effectiveFrom: appliesOn,
        })) });
      });
    }
    const [current, scheduledMap] = await Promise.all([
      readEffectiveRules(id),
      readScheduledEmployeeOverrides([id]),
    ]);
    return { ...current, scheduled: scheduledMap.get(id) || [], changed: changes.length, effectiveFrom: appliesOn.toISOString().slice(0, 10) };
  });

  app.get('/rules/history', async (request) => {
    const { employeeId } = request.query as { employeeId?: string };
    return prisma.ruleChange.findMany({
      where: employeeId ? { employeeId, scope: 'employee' } : undefined,
      orderBy: { changedAt: 'desc' }, take: 100,
    });
  });
}
