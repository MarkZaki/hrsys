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
export const setZkClientFactory = (next: Factory) => { factory = next; };
export const resetZkClientFactory = () => { factory = nativeFactory; };
export const createZkClient = (options: ZkOptions) => factory(options);
export function validAttendanceLog(record: { deviceUserId: string | number; recordTime: Date }) {
  const pin = String(record.deviceUserId).trim();
  if (!/^\d+$/.test(pin) || !(record.recordTime instanceof Date) || Number.isNaN(record.recordTime.getTime())) return null;
  return { pin, punchedAt: record.recordTime };
}
