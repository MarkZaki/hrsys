import { isIP } from 'node:net';
import { Prisma } from '../generated-client';
import prisma from '../prisma';

export const DEFAULT_RULES = {
  earlyDepartureRatio: 2,
  earlyDepartureDeduct: true,
  earlyDepartureUnit: 'minutes',
  lateArrivalRatio: 3,
  lateArrivalDeduct: true,
  lateArrivalUnit: 'minutes',
  earlyArrivalRatio: 0,
  absenceCalculation: 'without_permission',
  absenceWithPermissionDays: 1,
  absenceWithoutPermissionDays: 1.5,
  absenceCalculationUnit: 'days',
  earlyDepartureThreshold: null,
  earlyDepartureThresholdUnit: 'minutes',
  absenceAfter: 0,
  absenceAfterUnit: 'minutes',
  latenessGrace: 15,
  latenessGraceUnit: 'minutes',
  minimumCheckInEarly: 15,
  minimumCheckInUnit: 'minutes',
  departureDeviceIp: '192.168.1.201',
  checkInDeviceIp: '192.168.1.201',
  singlePunchHalfDay: false,
  monthlyRateFactor: 1.5,
  cutoff: 0,
  cutoffUnit: 'minutes',
  overtimeMultiplier: 1.5,
  overtimeUnit: 'hours',
  payrollPeriod: 'weekly',
  workDaysPerWeek: 6,
  hoursPerWorkday: 8,
  weekStartsOn: 6,
  duplicatePunchWindow: 3,
  duplicatePunchWindowUnit: 'minutes',
} as const;

export type RuleValues = { [K in keyof typeof DEFAULT_RULES]: typeof DEFAULT_RULES[K] };
export type RuleKey = keyof typeof DEFAULT_RULES;

const numericBounds: Partial<Record<RuleKey, [number, number]>> = {
  earlyDepartureRatio: [0, 100], lateArrivalRatio: [0, 100], earlyArrivalRatio: [0, 100],
  absenceWithPermissionDays: [0, 365], absenceWithoutPermissionDays: [0, 365],
  earlyDepartureThreshold: [0, 10080], absenceAfter: [0, 10080], latenessGrace: [0, 10080],
  minimumCheckInEarly: [0, 10080], monthlyRateFactor: [0, 100], cutoff: [0, 10080],
  overtimeMultiplier: [0, 100], workDaysPerWeek: [1, 7], hoursPerWorkday: [0.25, 24],
  weekStartsOn: [0, 6], duplicatePunchWindow: [0, 10080],
};
const enumValues: Partial<Record<RuleKey, readonly string[]>> = {
  earlyDepartureUnit: ['minutes', 'hours'], lateArrivalUnit: ['minutes', 'hours'],
  absenceCalculation: ['with_permission', 'without_permission'], absenceCalculationUnit: ['days', 'hours'],
  earlyDepartureThresholdUnit: ['minutes', 'hours', 'days'], absenceAfterUnit: ['minutes', 'hours', 'days'],
  latenessGraceUnit: ['minutes', 'hours', 'days'], minimumCheckInUnit: ['minutes', 'hours', 'days'],
  cutoffUnit: ['minutes', 'hours', 'days'], overtimeUnit: ['minutes', 'hours'], payrollPeriod: ['weekly', 'monthly'],
  duplicatePunchWindowUnit: ['minutes', 'hours'],
};
const booleanKeys = new Set<RuleKey>(['earlyDepartureDeduct', 'lateArrivalDeduct', 'singlePunchHalfDay']);
const ipKeys = new Set<RuleKey>(['departureDeviceIp', 'checkInDeviceIp']);
const nullableKeys = new Set<RuleKey>(['earlyDepartureThreshold']);

export function validateRulePatch(input: unknown, allowInherit = false): { values?: Partial<Record<RuleKey, unknown>>; error?: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'Rules must be an object.' };
  const clean: Partial<Record<RuleKey, unknown>> = {};
  for (const [name, value] of Object.entries(input as Record<string, unknown>)) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_RULES, name)) return { error: `Unknown rule: ${name}.` };
    const key = name as RuleKey;
    if (value === null && allowInherit) { clean[key] = null; continue; }
    if (value === null && nullableKeys.has(key)) { clean[key] = null; continue; }
    if (booleanKeys.has(key)) {
      if (typeof value !== 'boolean') return { error: `${name} must be true or false.` };
    } else if (numericBounds[key]) {
      const [min, max] = numericBounds[key]!;
      if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || ((key === 'weekStartsOn' || key === 'workDaysPerWeek') && !Number.isInteger(value))) {
        return { error: `${name} must be between ${min} and ${max}.` };
      }
    } else if (enumValues[key]) {
      if (typeof value !== 'string' || !enumValues[key]!.includes(value)) return { error: `${name} has an invalid value.` };
    } else if (ipKeys.has(key)) {
      if (typeof value !== 'string' || isIP(value) !== 4) return { error: `${name} must be a valid IPv4 address.` };
    }
    clean[key] = value;
  }
  return { values: clean };
}

function objectValues(value: unknown): Partial<Record<RuleKey, unknown>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Partial<Record<RuleKey, unknown>>;
}

export async function ensureRuleSettings() {
  const values = DEFAULT_RULES as unknown as Prisma.InputJsonValue;
  await prisma.ruleSettings.upsert({
    where: { id: 'global' },
    update: {},
    create: { id: 'global', values },
  });
}

const baselineDate = new Date('1970-01-01T00:00:00.000Z');
export const ruleDay = (value: Date) => new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));

/** Seed the current persisted settings as the initial version without mutating legacy rows. */
export async function ensureRuleVersions() {
  await ensureRuleSettings();
  const stored = await prisma.ruleSettings.findUniqueOrThrow({ where: { id: 'global' } });
  if (!await prisma.ruleVersion.findFirst({ where: { scopeKey: 'global' }, select: { id: true } })) {
    await prisma.ruleVersion.create({ data: { scopeKey: 'global', scope: 'global', effectiveFrom: baselineDate, values: stored.values as Prisma.InputJsonValue } });
  }
  const overrides = await prisma.employeeRuleOverride.findMany();
  const existing = new Set((await prisma.ruleVersion.findMany({ where: { scopeKey: { in: overrides.map((row) => `employee:${row.employeeId}`) } }, select: { scopeKey: true } })).map((row) => row.scopeKey));
  const missing = overrides.filter((row) => Object.keys(objectValues(row.values)).length && !existing.has(`employee:${row.employeeId}`));
  if (missing.length) await prisma.ruleVersion.createMany({ data: missing.map((row) => ({ scopeKey: `employee:${row.employeeId}`, scope: 'employee', employeeId: row.employeeId, effectiveFrom: baselineDate, values: row.values as Prisma.InputJsonValue })) });
}

export async function readRulesForEmployeesAt(employeeIds: string[], date: Date) {
  await ensureRuleVersions();
  const day = ruleDay(date);
  const keys = ['global', ...employeeIds.map((id) => `employee:${id}`)];
  const rows = await prisma.ruleVersion.findMany({ where: { scopeKey: { in: keys }, effectiveFrom: { lte: day } }, orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }] });
  const latest = new Map<string, typeof rows[number]>();
  for (const row of rows) if (!latest.has(row.scopeKey)) latest.set(row.scopeKey, row);
  const stored = await prisma.ruleSettings.findUniqueOrThrow({ where: { id: 'global' } });
  const global = { ...DEFAULT_RULES, ...objectValues(latest.get('global')?.values ?? stored.values) } as RuleValues;
  const overrides = new Map<string, Partial<Record<RuleKey, unknown>>>();
  for (const id of employeeIds) {
    const row = latest.get(`employee:${id}`);
    if (row) overrides.set(id, objectValues(row.values));
  }
  return { global, overrides };
}

export async function readGlobalRulesAt(date: Date): Promise<RuleValues> {
  return (await readRulesForEmployeesAt([], date)).global;
}

export async function readGlobalRules(): Promise<RuleValues> {
  return readGlobalRulesAt(new Date());
}

export async function readEffectiveRulesAt(employeeId: string, date: Date): Promise<{ global: RuleValues; overrides: Partial<Record<RuleKey, unknown>>; effective: RuleValues }> {
  const { global, overrides: map } = await readRulesForEmployeesAt([employeeId], date);
  const overrides = map.get(employeeId) || {};
  return { global, overrides, effective: { ...global, ...overrides } as RuleValues };
}

export async function readEffectiveRules(employeeId: string) { return readEffectiveRulesAt(employeeId, new Date()); }

export type ScheduledEmployeeOverride = {
  effectiveFrom: string;
  overrides: Partial<Record<RuleKey, unknown>>;
};

export async function readScheduledEmployeeOverrides(employeeIds?: string[]): Promise<Map<string, ScheduledEmployeeOverride[]>> {
  await ensureRuleVersions();
  const today = ruleDay(new Date());
  const rows = await prisma.ruleVersion.findMany({
    where: {
      scope: 'employee',
      effectiveFrom: { gt: today },
      ...(employeeIds ? { employeeId: { in: employeeIds } } : { employeeId: { not: null } }),
    },
    orderBy: [{ effectiveFrom: 'asc' }, { createdAt: 'desc' }],
  });
  const byEmployeeAndDate = new Map<string, Map<string, Partial<Record<RuleKey, unknown>>>>();
  for (const row of rows) {
    if (!row.employeeId) continue;
    const dateKey = row.effectiveFrom.toISOString().slice(0, 10);
    let dateMap = byEmployeeAndDate.get(row.employeeId);
    if (!dateMap) {
      dateMap = new Map();
      byEmployeeAndDate.set(row.employeeId, dateMap);
    }
    if (!dateMap.has(dateKey)) dateMap.set(dateKey, objectValues(row.values));
  }
  const result = new Map<string, ScheduledEmployeeOverride[]>();
  for (const [empId, dateMap] of byEmployeeAndDate) {
    result.set(empId, [...dateMap.entries()].map(([effectiveFrom, overrides]) => ({ effectiveFrom, overrides })));
  }
  return result;
}

export async function readActiveEmployeeOverrides(): Promise<Map<string, Partial<Record<RuleKey, unknown>>>> {
  await ensureRuleVersions();
  const today = ruleDay(new Date());
  const rows = await prisma.ruleVersion.findMany({
    where: { scope: 'employee', employeeId: { not: null }, effectiveFrom: { lte: today } },
    orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
  });
  const result = new Map<string, Partial<Record<RuleKey, unknown>>>();
  for (const row of rows) {
    if (!row.employeeId || result.has(row.employeeId)) continue;
    result.set(row.employeeId, objectValues(row.values));
  }
  return result;
}

export function jsonValue(value: unknown) {
  return JSON.stringify(value);
}

export function mergeRuleOverrideValues(previous: Record<string, unknown>, patch: Partial<Record<RuleKey, unknown>>) {
  const values = { ...previous };
  const changes = Object.entries(patch).filter(([key, value]) => previous[key] !== value && !(value === null && previous[key] === undefined));
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete values[key];
    else values[key] = value;
  }
  return { values, changes };
}
