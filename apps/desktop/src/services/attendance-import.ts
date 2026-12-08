import * as XLSX from 'xlsx';

export interface ImportedPunch {
  deviceUserId: string;
  timestamp: string;
  status?: string;
  verify?: string;
}

const normalizeHeader = (value: unknown) => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

function cairoInstant(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): Date {
  const target = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = target;
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  for (let i = 0; i < 4; i++) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(guess)).map((part) => [part.type, part.value]));
    guess += target - Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  }
  return new Date(guess);
}

function parseTimestamp(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  if (typeof value === 'number' && Number.isFinite(value)) {
    const parts = XLSX.SSF.parse_date_code(value);
    if (parts) return cairoInstant(parts.y, parts.m, parts.d, parts.H, parts.M, parts.S).toISOString();
  }
  const text = String(value ?? '').trim();
  if (!text) return null;
  const dmy = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
  if (dmy) {
    const [, day, month, year, hour = '0', minute = '0', second = '0'] = dmy;
    const date = cairoInstant(+year, +month, +day, +hour, +minute, +second);
    const calendar = new Date(Date.UTC(+year, +month - 1, +day));
    if (calendar.getUTCFullYear() !== +year || calendar.getUTCMonth() !== +month - 1 || calendar.getUTCDate() !== +day) return null;
    return date.toISOString();
  }
  const localDateTime = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (localDateTime) return cairoInstant(+localDateTime[1], +localDateTime[2], +localDateTime[3], +localDateTime[4], +localDateTime[5], +(localDateTime[6] || 0)).toISOString();
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function parseAttendanceExport(input: ArrayBuffer | Uint8Array): ImportedPunch[] {
  const workbook = XLSX.read(input, { type: 'array', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false });
  if (!rows.length) return [];
  const first = rows[0].map(normalizeHeader);
  const pinHeaders = ['pin', 'userid', 'deviceuserid', 'userno', 'employeeid', 'id'];
  const timeHeaders = ['datetime', 'timestamp', 'checktime', 'punchtime', 'recordtime', 'dateandtime'];
  const pinColumn = first.findIndex((header) => pinHeaders.includes(header));
  const timeColumn = first.findIndex((header) => timeHeaders.includes(header));
  const hasHeader = pinColumn >= 0 && timeColumn >= 0;
  const statusColumn = hasHeader ? first.findIndex((header) => ['status', 'state', 'punch'].includes(header)) : 2;
  const verifyColumn = hasHeader ? first.findIndex((header) => ['verify', 'verification', 'verifycode'].includes(header)) : 3;
  const start = hasHeader ? 1 : 0;
  const out: ImportedPunch[] = [];
  for (const row of rows.slice(start)) {
    const pin = String(row[hasHeader ? pinColumn : 0] ?? '').trim();
    const timestamp = parseTimestamp(row[hasHeader ? timeColumn : 1]);
    if (!/^\d+$/.test(pin) || !timestamp) continue;
    out.push({
      deviceUserId: pin,
      timestamp,
      ...(statusColumn >= 0 && row[statusColumn] !== '' ? { status: String(row[statusColumn]) } : {}),
      ...(verifyColumn >= 0 && row[verifyColumn] !== '' ? { verify: String(row[verifyColumn]) } : {}),
    });
  }
  return out;
}
