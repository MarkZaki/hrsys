import { afterEach, describe, expect, it, vi } from 'vitest';
import { createZkClient, resetZkClientFactory, setZkClientFactory, validAttendanceLog } from '../../../api/src/services/zk-device';

afterEach(() => resetZkClientFactory());

describe('ZKTeco integration adapter', () => {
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
});
