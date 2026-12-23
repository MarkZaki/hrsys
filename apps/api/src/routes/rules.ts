import { FastifyInstance } from 'fastify';
import { Prisma } from '../generated-client';
import prisma from '../prisma';
import { jsonValue, mergeRuleOverrideValues, readEffectiveRules, readEffectiveRulesAt, readGlobalRules, readGlobalRulesAt, ruleDay, validateRulePatch } from '../services/rules';

const actorId = (request: any) => request.user?.id as string | undefined;
function effectiveDate(value: unknown) {
  if (value === undefined) return ruleDay(new Date());
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export async function ruleRoutes(app: FastifyInstance) {
  app.get('/rules', async () => {
    const [global, overrides, history] = await Promise.all([
      readGlobalRules(),
      prisma.employeeRuleOverride.findMany({ include: { employee: { select: { id: true, fullName: true, employeeCode: true } } } }),
      prisma.ruleChange.findMany({ orderBy: { changedAt: 'desc' }, take: 20 }),
    ]);
    const overridden = overrides.filter((row) => Object.keys(row.values as object || {}).length > 0);
    const users = await prisma.user.findMany({ where: { id: { in: [...new Set(history.map((item) => item.changedById).filter((id): id is string => Boolean(id)))] } }, select: { id: true, fullName: true, username: true } });
    const actorNames = new Map(users.map((user) => [user.id, user.fullName || user.username]));
    return {
      global,
      overriddenEmployees: overridden.length,
      employeesWithOverrides: overridden.map((row) => ({ ...row.employee, fields: Object.keys(row.values as object || {}) })),
      history: history.map((item) => ({ ...item, changedByName: item.changedById ? actorNames.get(item.changedById) || item.changedById : null })),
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
    const employee = await prisma.employee.findUnique({ where: { id }, select: { id: true, fullName: true, employeeCode: true } });
    if (!employee) return reply.code(404).send({ error: 'Employee not found.' });
    return { employee, ...(await readEffectiveRules(id)) };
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
    return { ...(await readEffectiveRules(id)), changed: changes.length, effectiveFrom: appliesOn.toISOString().slice(0, 10) };
  });

  app.get('/rules/history', async (request) => {
    const { employeeId } = request.query as { employeeId?: string };
    return prisma.ruleChange.findMany({
      where: employeeId ? { employeeId, scope: 'employee' } : undefined,
      orderBy: { changedAt: 'desc' }, take: 100,
    });
  });
}
