import * as ExcelJS from 'exceljs';
import {
  AttendanceFormatError,
  countBreaks,
  normalizeEmpCode,
  parseAttendanceWorkbook,
  toIsoDate,
  toMinutes,
} from './attendance.parser';
import { summarize } from './attendance.service';

const HEADERS = [
  'Sr.No.', 'Emp.Code', 'Name', 'Date',
  'Time1', 'Time2', 'Time3', 'Time4', 'Time5', 'Break', 'Work',
];

const time = (h: number, m: number) => new Date(Date.UTC(1899, 11, 30, h, m));

async function workbook(rows: unknown[][], headers = HEADERS) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  ws.addRow(['Rockers Technologies']);
  ws.addRow(['Daily Presentism Report for Date : 17-12-2026']);
  ws.addRow(headers);
  rows.forEach((r) => ws.addRow(r));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe('attendance parser', () => {
  it('reads punches, totals and derives the break count', async () => {
    const { rows, errors } = await parseAttendanceWorkbook(
      await workbook([
        [1, 'RT - 020', 'A', '17-12-2026', '09:38', '13:43', '14:03', '15:13', '19:21', time(4, 28), time(5, 15)],
        [2, 100, 'B', '17-12-2026', '08:55', '17:56', '     ', '     ', '     ', time(0, 0), time(9, 1)],
      ]),
    );
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({
      empCode: 'RT - 020',
      date: '2026-12-17',
      punches: ['09:38', '13:43', '14:03', '15:13', '19:21'],
      breakMinutes: 268,
      workMinutes: 315,
      breakCount: 2,
    });
    expect(rows[1]).toMatchObject({ empCode: '100', breakCount: 0, workMinutes: 541 });
  });

  it('reports bad rows without dropping good ones', async () => {
    const { rows, errors } = await parseAttendanceWorkbook(
      await workbook([
        [1, 'A1', 'A', '31-02-2026', '09:00', '', '', '', '', '0:00', '0:00'],
        [2, 'A2', 'B', '17-12-2026', 'late', '', '', '', '', '0:00', '0:00'],
        [3, 'A3', 'C', '17-12-2026', '09:00', '', '', '', '', '', ''],
        [4, 'A4', 'D', '17-12-2026', '09:00', '18:00', '', '', '', '0:00', '9:00'],
      ]),
    );
    expect(rows.map((r) => r.empCode)).toEqual(['A4']);
    expect(errors.map((e) => e.row)).toEqual([4, 5, 6]);
  });

  it('rejects a file with missing columns or that is not a workbook', async () => {
    const noWork = await workbook([], HEADERS.filter((h) => h !== 'Work'));
    await expect(parseAttendanceWorkbook(noWork)).rejects.toThrow('Work');
    await expect(
      parseAttendanceWorkbook(Buffer.from('not a workbook')),
    ).rejects.toThrow(AttendanceFormatError);
  });

  it('normalizes codes, dates, durations and break counts', () => {
    expect(normalizeEmpCode('rt - ADM - 020')).toBe('RT-ADM-020');
    expect(toIsoDate('2026-12-17')).toBe('2026-12-17');
    expect(toIsoDate('32-01-2026')).toBeNull();
    expect(toMinutes('9:01')).toBe(541);
    expect([0, 1, 2, 3, 4, 5, 8].map(countBreaks)).toEqual([0, 0, 0, 1, 1, 2, 3]);
  });
});

describe('summarize', () => {
  it('averages over working days only', () => {
    const day = (punches: string[], work: number, brk: number, count: number) => ({
      punches,
      work_minutes: work,
      break_minutes: brk,
      break_count: count,
    });
    expect(
      summarize([
        day(['09:00', '18:00'], 540, 0, 0),
        day(['09:00', '13:00', '14:00'], 240, 60, 1),
        day([], 0, 0, 0),
      ]),
    ).toEqual({
      working_days: 2,
      total_work_minutes: 780,
      total_break_minutes: 60,
      total_breaks: 1,
      avg_work_minutes: 390,
      avg_break_minutes: 30,
      missing_punch_days: 1,
    });
  });
});
