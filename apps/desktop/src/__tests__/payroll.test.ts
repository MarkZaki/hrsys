import { describe, expect, it } from 'vitest';
import { calculateEmployeePay } from '../../../api/src/services/payroll-math';
import { weeklyRate } from '../../../api/src/routes/payroll';

const day = (date: string, changes: Record<string, unknown> = {}) => ({ id: date, workDate: new Date(`${date}T00:00:00Z`), status: 'on_time', absenceNotified: false, lateMinutes: 0, earlyMinutes: 0, earlyOutMinutes: 0, overtimeMinutes: 0, punchIn: null, punchOut: null, ...changes });

describe('transparent weekly payroll arithmetic', () => {
  it('converts each configured pay unit and monthly factor to weekly base', () => {
    expect(weeklyRate(25, 'hour', 6, 8)).toBe(1200); // 25/hour × 8 hours/day × 6 workdays.
    expect(weeklyRate(200, 'day', 6, 8)).toBe(1200); // 200/day × 6 workdays.
    expect(weeklyRate(1000, 'week', 6, 8)).toBe(1000);
    expect(weeklyRate(12000, 'month', 6, 8, 1.5)).toBeCloseTo(4153.846, 2); // 12,000 × 12/52 × 1.5 monthly factor.
  });

  it('matches a hand-checked fixture for lateness, early exit, absence, overtime, and bonus', () => {
    const days = [
      day('2026-11-30', { lateMinutes: 20, earlyMinutes: 30, earlyOutMinutes: 10, overtimeMinutes: 60, status: 'late' }),
      day('2026-12-01', { status: 'absent', absenceNotified: false }),
    ];
    const result = calculateEmployeePay({
      days, weeklyAmount: 1000, baseAmount: 1000, workDays: 5, hoursPerDay: 8, overriddenFields: [],
      rules: { lateArrivalRatio: 3, lateArrivalDeduct: true, lateArrivalUnit: 'minutes', earlyDepartureRatio: 2, earlyDepartureDeduct: true, earlyDepartureUnit: 'minutes', overtimeMultiplier: 1.5, overtimeUnit: 'hours', earlyArrivalRatio: 1, absenceWithPermissionDays: 1, absenceWithoutPermissionDays: 1.5, singlePunchHalfDay: false },
    });
    // Hour rate = 1,000 / (5 × 8) = 25; minute rate = 25/60.
    // Late: 20 × 3 × 25/60 = 25. Early exit: 10 × 2 × 25/60 = 8.33.
    // Absence: 1.5 × (1,000/5) = 300. OT: 1 × 1.5 × 25 = 37.50.
    // Early bonus: 30 × 1 × 25/60 = 12.50. Net = 1,000 - 333.33 + 50 = 716.67.
    expect(result.lines.map((line) => [line.type, line.amount])).toEqual([
      ['late', 25], ['early_departure', 8.33], ['overtime', 37.5], ['early_arrival_bonus', 12.5], ['absence', 300],
    ]);
    expect(result.deductions).toBe(333.33); expect(result.additions).toBe(50); expect(result.netAmount).toBe(716.67);
  });

  it('uses employee rule attribution and the half-day rule for a reviewed single punch', () => {
    const result = calculateEmployeePay({ days: [day('2026-12-02', { status: 'incomplete' })], weeklyAmount: 1200, baseAmount: 1200, workDays: 6, hoursPerDay: 8, overriddenFields: ['singlePunchHalfDay'], rules: { lateArrivalRatio: 0, lateArrivalDeduct: false, lateArrivalUnit: 'minutes', earlyDepartureRatio: 0, earlyDepartureDeduct: false, earlyDepartureUnit: 'minutes', overtimeMultiplier: 0, overtimeUnit: 'hours', earlyArrivalRatio: 0, absenceWithPermissionDays: 1, absenceWithoutPermissionDays: 1.5, singlePunchHalfDay: true } });
    expect(result.lines[0]).toMatchObject({ type: 'incomplete_half_day', count: 1, quantity: 0.5, source: 'employee_override', amount: 100 });
    expect(result.netAmount).toBe(1100);
  });
});
