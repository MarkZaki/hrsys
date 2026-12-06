export interface PayDay { id: string; workDate: Date; status: string; absenceNotified: boolean; lateMinutes: number; earlyMinutes: number; earlyOutMinutes: number; overtimeMinutes: number; punchIn: Date | null; punchOut: Date | null }
export interface PayLine { type: string; count: number; quantity: number; unit: string; rule: string; source: string; amount: number; dates: string[] }
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const duration = (value: number, unit: unknown) => unit === 'hours' ? value / 60 : value;

export function calculateEmployeePay(input: { days: PayDay[]; rules: Record<string, unknown>; overriddenFields: string[]; weeklyAmount: number; baseAmount: number; workDays: number; hoursPerDay: number }) {
  const { days, rules, overriddenFields, weeklyAmount, workDays, hoursPerDay } = input;
  const minuteRate = weeklyAmount / (workDays * hoursPerDay * 60); const dayRate = weeklyAmount / workDays;
  const lines: PayLine[] = []; const source = (key: string) => overriddenFields.includes(key) ? 'employee_override' : 'global';
  const addMinutes = (type: string, total: number, ratio: number, enabled: boolean, unit: unknown, field: string) => {
    if (!enabled || total <= 0 || ratio <= 0) return;
    const quantity = duration(total, unit) * ratio; const unitRate = unit === 'hours' ? minuteRate * 60 : minuteRate;
    const matching = days.filter((d) => type === 'late' ? d.lateMinutes > 0 : type === 'early_departure' ? d.earlyOutMinutes > 0 : type === 'overtime' ? d.overtimeMinutes > 0 : d.earlyMinutes > 0);
    lines.push({ type, count: matching.length, quantity: round(quantity), unit: unit === 'hours' ? 'hours' : 'minutes', rule: field, source: source(field), amount: round(quantity * unitRate), dates: matching.map((d) => d.workDate.toISOString().slice(0, 10)) });
  };
  addMinutes('late', days.reduce((n, d) => n + d.lateMinutes, 0), Number(rules.lateArrivalRatio), Boolean(rules.lateArrivalDeduct), rules.lateArrivalUnit, 'lateArrivalRatio');
  addMinutes('early_departure', days.reduce((n, d) => n + d.earlyOutMinutes, 0), Number(rules.earlyDepartureRatio), Boolean(rules.earlyDepartureDeduct), rules.earlyDepartureUnit, 'earlyDepartureRatio');
  addMinutes('overtime', days.reduce((n, d) => n + d.overtimeMinutes, 0), Number(rules.overtimeMultiplier), true, rules.overtimeUnit, 'overtimeMultiplier');
  addMinutes('early_arrival_bonus', days.reduce((n, d) => n + d.earlyMinutes, 0), Number(rules.earlyArrivalRatio), true, rules.lateArrivalUnit, 'earlyArrivalRatio');
  for (const config of [
    { permission: true, rule: 'absenceWithPermissionDays', value: Number(rules.absenceWithPermissionDays) },
    { permission: false, rule: 'absenceWithoutPermissionDays', value: Number(rules.absenceWithoutPermissionDays) },
  ]) {
    const matching = days.filter((d) => d.status === 'absent' && d.absenceNotified === config.permission); const quantity = matching.length * config.value;
    if (quantity) lines.push({ type: 'absence', count: matching.length, quantity: round(quantity), unit: 'days', rule: config.rule, source: source(config.rule), amount: round(quantity * dayRate), dates: matching.map((d) => d.workDate.toISOString().slice(0, 10)) });
  }
  if (Boolean(rules.singlePunchHalfDay)) {
    const matching = days.filter((d) => d.status === 'incomplete');
    if (matching.length) lines.push({ type: 'incomplete_half_day', count: matching.length, quantity: matching.length * 0.5, unit: 'days', rule: 'singlePunchHalfDay', source: source('singlePunchHalfDay'), amount: round(matching.length * 0.5 * dayRate), dates: matching.map((d) => d.workDate.toISOString().slice(0, 10)) });
  }
  const deductions = round(lines.filter((l) => l.type !== 'overtime' && l.type !== 'early_arrival_bonus').reduce((n, l) => n + l.amount, 0));
  const additions = round(lines.filter((l) => l.type === 'overtime' || l.type === 'early_arrival_bonus').reduce((n, l) => n + l.amount, 0));
  return { lines, deductions, additions, netAmount: round(input.baseAmount - deductions + additions) };
}
