import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, validateRulePatch } from '../../../api/src/services/rules';

describe('configurable attendance and payroll rules', () => {
  it('ships the agreed editable defaults', () => {
    expect(DEFAULT_RULES).toMatchObject({
      lateArrivalRatio: 3,
      earlyDepartureRatio: 2,
      earlyArrivalRatio: 0,
      latenessGrace: 15,
      overtimeMultiplier: 1.5,
      absenceWithPermissionDays: 1,
      absenceWithoutPermissionDays: 1.5,
      payrollPeriod: 'weekly',
      weekStartsOn: 6,
    });
  });

  it.each([
    ['valid zero bonus', { earlyArrivalRatio: 0 }, undefined],
    ['valid maximum ratio', { lateArrivalRatio: 100 }, undefined],
    ['negative ratio', { lateArrivalRatio: -0.1 }, 'lateArrivalRatio'],
    ['ratio above sensible maximum', { overtimeMultiplier: 100.1 }, 'overtimeMultiplier'],
    ['grace boundary value', { latenessGrace: 15 }, undefined],
    ['too-large time threshold', { absenceAfter: 10081 }, 'absenceAfter'],
    ['empty early-departure threshold', { earlyDepartureThreshold: null }, undefined],
    ['invalid unit', { latenessGraceUnit: 'weeks' }, 'latenessGraceUnit'],
    ['invalid permission choice', { absenceCalculation: 'unknown' }, 'absenceCalculation'],
    ['valid device IPv4', { checkInDeviceIp: '192.168.1.201' }, undefined],
    ['invalid device IP', { departureDeviceIp: '192.168.1.999' }, 'departureDeviceIp'],
    ['boolean as number', { singlePunchHalfDay: 1 }, 'singlePunchHalfDay'],
    ['override inheritance', { lateArrivalRatio: null }, undefined],
  ])('%s', (_label, patch, expectedError) => {
    const parsed = validateRulePatch(patch, true);
    if (expectedError) expect(parsed.error).toContain(expectedError);
    else expect(parsed.error).toBeUndefined();
  });

  it('rejects unknown fields instead of persisting arbitrary settings', () => {
    expect(validateRulePatch({ arbitrarySetting: 42 }).error).toContain('Unknown rule');
  });
});
