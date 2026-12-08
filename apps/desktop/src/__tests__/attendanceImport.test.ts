import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { parseAttendanceExport } from '../services/attendance-import';

describe('attendance file import', () => {
  it('reads headed CSV columns and skips malformed rows without dropping unknown numeric IDs', () => {
    const csv = 'PIN,DateTime,State,Verify\n77,2026-12-01 09:00:00,0,1\n999,01/12/2026 17:00:00,1,1\nbad,not-a-date,0,1';
    const result = parseAttendanceExport(new TextEncoder().encode(csv));
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ deviceUserId: '77', timestamp: '2026-12-01T07:00:00.000Z', status: '0', verify: '1' });
    expect(result[1].deviceUserId).toBe('999');
  });

  it('reads headerless tab-separated ZKTeco USB exports', () => {
    const text = '12\t2026-12-02 08:59:00\t0\t1\t0\r\n13\t2026-12-02 09:00:00\t1\t1\t0';
    expect(parseAttendanceExport(new TextEncoder().encode(text))).toHaveLength(2);
  });

  it('reads XLSX worksheet rows', () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['User ID', 'Check Time'], [4, '2026-12-03 09:00:00']]), 'Attendance');
    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    expect(parseAttendanceExport(buffer)).toMatchObject([{ deviceUserId: '4', timestamp: '2026-12-03T07:00:00.000Z' }]);
  });
});
