import { afterEach, describe, expect, it, vi } from 'vitest';
import { createZkClient, resetZkClientFactory, setZkClientFactory, validAttendanceLog, withDeviceQueue } from '../../../api/src/services/zk-device';
import { parseAdmsAttendance } from '../../../api/src/routes/iclock';
import { clearDeviceRetryState, devicePollReady, deviceRetryReady, getDeviceRetryStatus, jitteredPollSeconds, recordDeviceFailure, recordDeviceSuccess, retryDelaySeconds, scheduleDevicePoll, tryAcquireManualSync } from '../../../api/src/services/device-polling';

afterEach(() => resetZkClientFactory());

describe('ZKTeco integration adapter', () => {
  it('backs off failed polls and resets the schedule after a successful poll', () => {
    clearDeviceRetryState();
    expect([1, 2, 3, 4, 5].map((count) => retryDelaySeconds(count, () => 0.5))).toEqual([15, 30, 60, 300, 300]);
    expect(recordDeviceFailure('terminal-a', 1000, () => 0.5)).toBe(15);
    expect(deviceRetryReady('terminal-a', 15999)).toBe(false);
    expect(deviceRetryReady('terminal-a', 16000)).toBe(true);
    recordDeviceFailure('terminal-a', 2000, () => 0.5);
    expect(deviceRetryReady('terminal-a', 31999)).toBe(false);
    recordDeviceSuccess('terminal-a');
    expect(deviceRetryReady('terminal-a', 2000)).toBe(true);
  });

  it('jits polls, enforces a 15 second floor, and opens a bounded circuit after repeated failures', () => {
    clearDeviceRetryState();
    expect(jitteredPollSeconds(10, () => 0)).toBe(15);
    expect(jitteredPollSeconds(60, () => 1)).toBe(66);
    expect(devicePollReady('strict-terminal', 60, 1000, () => 0.5)).toBe(false);
    expect(devicePollReady('strict-terminal', 60, 60999, () => 0.5)).toBe(false);
    expect(devicePollReady('strict-terminal', 60, 61000, () => 0.5)).toBe(true);
    scheduleDevicePoll('strict-terminal', 60, 61000, () => 0.5);
    expect(devicePollReady('strict-terminal', 60, 121000, () => 0.5)).toBe(true);
    for (let i = 0; i < 5; i++) recordDeviceFailure('strict-terminal', 200000, () => 0.5);
    expect(getDeviceRetryStatus('strict-terminal', 200000)).toMatchObject({ failures: 5, retryInSeconds: 300, circuitOpen: true });
    recordDeviceSuccess('strict-terminal');
    expect(getDeviceRetryStatus('strict-terminal', 200000).circuitOpen).toBe(false);
  });

  it('debounces duplicate manual sync requests per terminal', () => {
    clearDeviceRetryState();
    expect(tryAcquireManualSync('terminal-a', 1000)).toBe(true);
    expect(tryAcquireManualSync('terminal-a', 5999)).toBe(false);
    expect(tryAcquireManualSync('terminal-a', 6000)).toBe(true);
    expect(tryAcquireManualSync('terminal-b', 1000)).toBe(true);
  });

  it('serializes concurrent work for one device', async () => {
    let active = 0;
    let maximum = 0;
    await Promise.all(Array.from({ length: 20 }, () => withDeviceQueue('terminal-a', async () => {
      active += 1;
      maximum = Math.max(maximum, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active -= 1;
    })));
    expect(maximum).toBe(1);
  });

  it('passes configurable TCP target and key to the library client', async () => {
    const connect = vi.fn(); const disconnect = vi.fn(); const getInfo = vi.fn().mockResolvedValue({ userCounts: 2 });
    const factory = vi.fn().mockResolvedValue({ connect, disconnect, getInfo });
    setZkClientFactory(factory);
    const options = { ip: '192.168.1.201', port: 4370, timeout: 5000, commKey: 0 };
    const client = await createZkClient(options);
    await client.connect();
    expect(factory).toHaveBeenCalledWith(options);
    expect(await client.getInfo()).toEqual({ userCounts: 2 });
    await client.disconnect();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it.each([
    ['valid log', '12', new Date('2026-12-01T07:00:00Z'), { pin: '12', punchedAt: new Date('2026-12-01T07:00:00Z') }],
    ['number id', 2, new Date('2026-12-01T08:00:00Z'), { pin: '2', punchedAt: new Date('2026-12-01T08:00:00Z') }],
    ['non-numeric ID', 'A12', new Date(), null],
    ['invalid date', '12', new Date('invalid'), null],
    ['blank ID', '', new Date(), null],
  ])('normalizes %s', (_label, id, time, expected) => {
    expect(validAttendanceLog({ deviceUserId: id as string | number, recordTime: time as Date })).toEqual(expected);
  });

  it('simulates an ADMS ATTLOG upload and retains numeric unknown employee IDs', () => {
    const rows = parseAdmsAttendance([
      '12\t2026-12-01 09:15:00\t0\t1',
      '999\t2026-12-01 17:05:00\t1\t1',
      'bad-id\t2026-12-01 12:00:00\t0\t1',
      '13\tinvalid\t0\t1',
    ].join('\r\n'), 'Africa/Cairo');
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.pin)).toEqual(['12', '999']);
    expect(rows[0].punchedAt.toISOString()).toBe('2026-12-01T07:15:00.000Z');
    expect(rows[1].payloadRaw).toBe('999\t2026-12-01 17:05:00\t1\t1');
  });
});
