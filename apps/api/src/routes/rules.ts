import { FastifyInstance } from 'fastify';
import { Prisma } from '../generated-client';
import prisma from '../prisma';
import { jsonValue, readEffectiveRules, readGlobalRules, validateRulePatch } from '../services/rules';

const actorId = (request: any) => request.user?.id as string | undefined;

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
    const parsed = validateRulePatch(request.body);
    if (parsed.error || !parsed.values) return reply.code(400).send({ error: parsed.error || 'Invalid rules.' });
    const current = await readGlobalRules();
    const next = { ...current, ...parsed.values };
    const changes = Object.entries(parsed.values).filter(([key, value]) => current[key as keyof typeof current] !== value);
    if (changes.length === 0) return { global: current, changed: 0 };
    const userId = actorId(request);
    await prisma.$transaction(async (tx) => {
      await tx.ruleSettings.upsert({
        where: { id: 'global' },
        update: { values: next as Prisma.InputJsonValue, version: { increment: 1 } },
        create: { id: 'global', values: next as Prisma.InputJsonValue },
      });
      await tx.ruleChange.createMany({ data: changes.map(([field, value]) => ({
        scope: 'global', field, oldValue: jsonValue(current[field as keyof typeof current]),
        newValue: jsonValue(value), changedById: userId,
      })) });
    });
    return { global: next, changed: changes.length };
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
    const body = request.body as { overrides?: unknown };
    const parsed = validateRulePatch(body?.overrides, true);
    if (parsed.error || !parsed.values) return reply.code(400).send({ error: parsed.error || 'Invalid overrides.' });
    const before = await prisma.employeeRuleOverride.findUnique({ where: { employeeId: id } });
    const previous = (before?.values && typeof before.values === 'object' && !Array.isArray(before.values) ? before.values : {}) as Record<string, unknown>;
    const next: Record<string, unknown> = { ...previous };
    for (const [key, value] of Object.entries(parsed.values)) {
      if (value === null) delete next[key]; else next[key] = value;
    }
    const changes = Object.entries(parsed.values).filter(([key, value]) => previous[key] !== value && !(value === null && previous[key] === undefined));
    if (changes.length > 0) {
      await prisma.$transaction(async (tx) => {
        await tx.employeeRuleOverride.upsert({
          where: { employeeId: id },
          update: { values: next as Prisma.InputJsonValue },
          create: { employeeId: id, values: next as Prisma.InputJsonValue },
        });
        await tx.ruleChange.createMany({ data: changes.map(([field, value]) => ({
          scope: 'employee', employeeId: id, field,
          oldValue: previous[field] === undefined ? null : jsonValue(previous[field]),
          newValue: value === null ? null : jsonValue(value), changedById: actorId(request),
        })) });
      });
    }
    return { ...(await readEffectiveRules(id)), changed: changes.length };
  });

  app.get('/rules/history', async (request) => {
    const { employeeId } = request.query as { employeeId?: string };
    return prisma.ruleChange.findMany({
      where: employeeId ? { employeeId, scope: 'employee' } : undefined,
      orderBy: { changedAt: 'desc' }, take: 100,
    });
  });
}
