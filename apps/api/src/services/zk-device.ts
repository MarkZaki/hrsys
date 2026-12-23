export interface ZkClient {
  connect(): Promise<void>; disconnect(): Promise<void>; getInfo(): Promise<unknown>; getUsers(): Promise<Array<{ uid: number; userId: string | number; name: string }>>;
  getAttendances(): Promise<Array<{ deviceUserId: string | number; recordTime: Date; punch?: number; status?: number }>>;
  getTime(): Promise<Date>; setTime(date?: Date): Promise<void>;
}
export type ZkOptions = { ip: string; port: number; timeout: number; commKey: number };
type Factory = (options: ZkOptions) => Promise<ZkClient>;

const nativeFactory: Factory = async (options) => {
  // Runtime import preserves this API's CommonJS build while loading the ESM-only SDK.
  const importModule = new Function('name', 'return import(name)') as (name: string) => Promise<any>;
  const sdk = await importModule('@graphland/zkteco');
  return new sdk.ZKTecoClient(options) as ZkClient;
};
let factory: Factory = nativeFactory;
const deviceQueues = new Map<string, Promise<void>>();

/** Serialize every TCP session for a physical terminal within this API process. */
export async function withDeviceQueue<T>(deviceId: string, task: () => Promise<T>): Promise<T> {
  const previous = deviceQueues.get(deviceId) ?? Promise.resolve();
  let release!: () => void;
  const turn = new Promise<void>((resolve) => { release = resolve; });
  const queued = previous.then(() => turn);
  deviceQueues.set(deviceId, queued);
  await previous;
  try { return await task(); }
  finally {
    release();
    if (deviceQueues.get(deviceId) === queued) deviceQueues.delete(deviceId);
  }
}

export function isDeviceBusy(deviceId: string) { return deviceQueues.has(deviceId); }

export const setZkClientFactory = (next: Factory) => { factory = next; };
export const resetZkClientFactory = () => { factory = nativeFactory; };
export const createZkClient = (options: ZkOptions) => factory(options);
export function validAttendanceLog(record: { deviceUserId: string | number; recordTime: Date }) {
  const pin = String(record.deviceUserId).trim();
  if (!/^\d+$/.test(pin) || !(record.recordTime instanceof Date) || Number.isNaN(record.recordTime.getTime())) return null;
  return { pin, punchedAt: record.recordTime };
}

export type DeviceInfoCounts = { userCounts?: unknown; logCounts?: unknown };

/** Reject apparently successful SDK reads when the device's declared snapshot size disagrees.
 * The SDK returns only complete fixed-width records and may otherwise hide a short final frame.
 */
export function assertCompleteDeviceSnapshot(info: unknown, users: unknown[], attendance: unknown[]) {
  if (!info || typeof info !== 'object') return;
  const counts = info as DeviceInfoCounts;
  for (const [name, declared, received] of [
    ['users', counts.userCounts, users.length],
    ['attendance', counts.logCounts, attendance.length],
  ] as const) {
    if (typeof declared === 'number' && Number.isInteger(declared) && declared >= 0 && declared !== received) {
      throw new Error(`Incomplete ZKTeco ${name} transfer: device reports ${declared}, received ${received}.`);
    }
  }
}
