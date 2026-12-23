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
  weekStartsOn: 0,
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

export async function readGlobalRules(): Promise<RuleValues> {
  await ensureRuleSettings();
  const stored = await prisma.ruleSettings.findUniqueOrThrow({ where: { id: 'global' } });
  return { ...DEFAULT_RULES, ...objectValues(stored.values) } as RuleValues;
}

export async function readEffectiveRules(employeeId: string): Promise<{ global: RuleValues; overrides: Partial<Record<RuleKey, unknown>>; effective: RuleValues }> {
  const [global, row] = await Promise.all([
    readGlobalRules(),
    prisma.employeeRuleOverride.findUnique({ where: { employeeId } }),
  ]);
  const overrides = objectValues(row?.values);
  return { global, overrides, effective: { ...global, ...overrides } as RuleValues };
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
