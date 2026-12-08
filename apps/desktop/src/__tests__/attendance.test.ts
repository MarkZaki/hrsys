import { describe, expect, it } from 'vitest';
import { classifyAttendance, deduplicatePunches } from '../../../api/src/services/attendance-classifier';

const base = new Date('2026-12-01T09:00:00.000Z');
const at = (minutes: number) => new Date(base.getTime() + minutes * 60_000);
const input = (inMinute: number | null, outMinute: number | null, extra = {}) => ({
  shiftStart: base, shiftEnd: at(480), punchIn: inMinute == null ? null : at(inMinute), punchOut: outMinute == null ? null : at(outMinute), graceMinutes: 15, ...extra,
});

describe('shift attendance classification', () => {
  it.each([
    ['exactly on time', 0, 480, 'on_time', 0, 0, 0, 0],
    ['one minute early', -1, 480, 'early_arrival', 1, 0, 0, 0],
    ['minimum early bound', -15, 480, 'early_arrival', 15, 0, 0, 0],
    ['before minimum accepted check-in', -20, 480, 'early_arrival', 20, 0, 0, 0],
    ['one minute late within grace', 1, 480, 'on_time', 0, 0, 0, 0],
    ['exact grace boundary', 15, 480, 'on_time', 0, 0, 0, 0],
    ['one minute beyond grace charges full late duration', 16, 480, 'late', 0, 16, 0, 0],
    ['late ten minutes beyond grace', 25, 480, 'late', 0, 25, 0, 0],
    ['early departure one minute', 0, 479, 'early_departure', 0, 0, 1, 0],
    ['early departure threshold equal', 0, 470, 'on_time', 0, 0, 0, 0, { earlyDepartureThresholdMinutes: 10 }],
    ['early departure threshold exceeded', 0, 469, 'early_departure', 0, 0, 11, 0, { earlyDepartureThresholdMinutes: 10 }],
    ['no early departure threshold', 0, 470, 'early_departure', 0, 0, 10, 0, { earlyDepartureThresholdMinutes: null }],
    ['overtime one minute', 0, 481, 'overtime', 0, 0, 0, 1],
    ['overtime full hour', 0, 540, 'overtime', 0, 0, 0, 60],
    ['no punches absent', null, null, 'absent', 0, 0, 0, 0],
    ['check-in only incomplete', 0, null, 'incomplete', 0, 0, 0, 0],
    ['check-out only incomplete', null, 480, 'incomplete', 0, 0, 0, 0],
    ['approved annual leave', 0, 480, 'leave', 0, 0, 0, 0, { leaveKind: 'annual' }],
    ['sick leave without punches', null, null, 'leave', 0, 0, 0, 0, { leaveKind: 'sick' }],
    ['scheduled day off', 0, 480, 'day_off', 0, 0, 0, 0, { dayOff: true }],
    ['holiday wins over missing punch', null, null, 'day_off', 0, 0, 0, 0, { dayOff: true }],
    ['unassigned shift', null, null, 'unassigned', 0, 0, 0, 0, { shiftStart: null, shiftEnd: null }],
    ['absence threshold exceeded', 31, 480, 'absent', 0, 0, 0, 0, { absenceAfterMinutes: 30 }],
    ['absence threshold exactly reached is not after threshold', 30, 480, 'late', 0, 30, 0, 0, { absenceAfterMinutes: 30 }],
    ['overnight shift exact end', 0, 1440, 'on_time', 0, 0, 0, 0, { shiftEnd: at(1440) }],
    ['overnight shift overtime', 0, 1460, 'overtime', 0, 0, 0, 20, { shiftEnd: at(1440) }],
    ['multiple flags choose late status and retain overtime', 20, 500, 'late', 0, 20, 0, 20],
  ])('%s', (_name, inMinute, outMinute, status, early, late, earlyOut, overtime, extra = {}) => {
    const result = classifyAttendance(input(inMinute as number | null, outMinute as number | null, extra as object));
    expect(result).toEqual({ status, earlyMinutes: early, lateMinutes: late, earlyOutMinutes: earlyOut, overtimeMinutes: overtime });
  });
});

describe('duplicate fingerprint handling', () => {
  it('ignores repeated punches inside the configured window and keeps the next valid punch', () => {
    const punches = [at(4), at(0), at(2), at(480), at(481)];
    expect(deduplicatePunches(punches, 3)).toEqual([at(0), at(4), at(480)]);
  });

  it('keeps all punches when the configured window is zero', () => {
    expect(deduplicatePunches([at(0), at(1)], 0)).toEqual([at(0), at(1)]);
  });
});
