import { describe, expect, it } from 'vitest';
import { assertCompleteDeviceSnapshot, validAttendanceLog, withDeviceQueue } from '../../../api/src/services/zk-device';

describe('ZKTeco sync safety', () => {
  it('serializes device sessions while allowing different devices to proceed', async () => {
    let active = 0; let maxActive = 0;
    const work = (id: string) => withDeviceQueue(id, async () => { active++; maxActive = Math.max(maxActive, active); await new Promise((resolve) => setTimeout(resolve, 8)); active--; });
    await Promise.all([work('same'), work('same')]);
    expect(maxActive).toBe(1);
    await Promise.all([work('a'), work('b')]);
    expect(maxActive).toBe(2);
  });

  it('rejects partial snapshots before any attendance rows can be written', () => {
    expect(() => assertCompleteDeviceSnapshot({ userCounts: 2, logCounts: 3 }, [{}, {}], [{}, {}, {}])).not.toThrow();
    expect(() => assertCompleteDeviceSnapshot({ userCounts: 2, logCounts: 3 }, [{}], [{}, {}, {}])).toThrow(/users transfer/);
    expect(() => assertCompleteDeviceSnapshot({ userCounts: 2, logCounts: 3 }, [{}, {}], [{}, {}])).toThrow(/attendance transfer/);
  });

  it('rejects malformed attendance while preserving the numeric PIN text', () => {
    expect(validAttendanceLog({ deviceUserId: 'x', recordTime: new Date() })).toBeNull();
    expect(validAttendanceLog({ deviceUserId: '17', recordTime: new Date(Number.NaN) })).toBeNull();
    expect(validAttendanceLog({ deviceUserId: '0017', recordTime: new Date('2026-12-23T09:00:00Z') })?.pin).toBe('0017');
  });
});
