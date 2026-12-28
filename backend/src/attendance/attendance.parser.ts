import * as ExcelJS from 'exceljs';

export interface ParsedRow {
  rowNumber: number;
  empCode: string;
  name: string;
  date: string; // yyyy-MM-dd
  punches: string[]; // HH:mm, in the order the report lists them
  workMinutes: number;
  breakMinutes: number;
  breakCount: number;
}

export interface RowError {
  row: number;
  message: string;
}

export interface ParseResult {
  rows: ParsedRow[];
  errors: RowError[];
}

/** The file as a whole is unusable (wrong format or missing columns). */
export class AttendanceFormatError extends Error {}

const REQUIRED_COLUMNS = [
  { key: 'empcode', label: 'Emp.Code' },
  { key: 'date', label: 'Date' },
  { key: 'time1', label: 'Time1' },
  { key: 'time2', label: 'Time2' },
  { key: 'break', label: 'Break' },
  { key: 'work', label: 'Work' },
];

/** "RT - 136", "rt-136" and "RT-136" are the same employee code. */
export function normalizeEmpCode(code: string): string {
  return code.replace(/\s+/g, '').toUpperCase();
}

const headerKey = (text: string) => text.toLowerCase().replace(/[\s._]/g, '');

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object' && !(value instanceof Date)) {
    if ('result' in value) return cellText(value.result as ExcelJS.CellValue);
    if ('richText' in value) {
      return value.richText.map((t) => t.text).join('').trim();
    }
    if ('text' in value) return String(value.text).trim();
    return '';
  }
  return String(value).trim();
}

/** Unwraps a formula cell to its computed value. */
function rawValue(value: ExcelJS.CellValue): ExcelJS.CellValue {
  if (value && typeof value === 'object' && 'result' in value) {
    return value.result as ExcelJS.CellValue;
  }
  return value;
}

/** Reads an "h:mm" duration or clock time into minutes. */
export function toMinutes(value: ExcelJS.CellValue): number | null {
  const v = rawValue(value);
  // Time-formatted cells arrive as dates counted from 1899-12-30 (UTC).
  if (v instanceof Date) {
    const epoch = Date.UTC(1899, 11, 30);
    const minutes = Math.round((v.getTime() - epoch) / 60000);
    return minutes >= 0 ? minutes : null;
  }
  if (typeof v === 'number') return v >= 0 ? Math.round(v * 1440) : null;
  const match = /^(\d{1,3}):([0-5]\d)(?::[0-5]\d)?$/.exec(cellText(v));
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Accepts dd-MM-yyyy, dd/MM/yyyy, yyyy-MM-dd or a real date cell. */
export function toIsoDate(value: ExcelJS.CellValue): string | null {
  const v = rawValue(value);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const text = cellText(v);
  let y: number, m: number, d: number;
  let match = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(text);
  if (match) {
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
    if (!match) return null;
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

/**
 * Punches alternate in / out. A break is every gap after an "out" punch
 * that is followed by another punch. With an odd number of punches the
 * last one has no matching "out"; the report counts that gap as break.
 */
export function countBreaks(punchCount: number): number {
  return Math.max(0, Math.floor((punchCount - 1) / 2));
}

export async function parseAttendanceWorkbook(
  buffer: Buffer,
): Promise<ParseResult> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  } catch {
    throw new AttendanceFormatError(
      'The file could not be read. Upload the report as an .xlsx workbook.',
    );
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) throw new AttendanceFormatError('The workbook has no sheets.');

  // The report has title rows above the column headers.
  let headerRow = 0;
  const columns = new Map<string, number>();
  for (let r = 1; r <= Math.min(sheet.rowCount, 15) && !headerRow; r++) {
    const found = new Map<string, number>();
    sheet.getRow(r).eachCell((cell, col) => {
      const key = headerKey(cellText(cell.value));
      if (key) found.set(key, col);
    });
    if (found.has('empcode')) {
      headerRow = r;
      found.forEach((col, key) => columns.set(key, col));
    }
  }

  const missing = REQUIRED_COLUMNS.filter((c) => !columns.has(c.key)).map(
    (c) => c.label,
  );
  if (missing.length) {
    throw new AttendanceFormatError(
      `Missing required column(s): ${missing.join(', ')}.`,
    );
  }

  const timeColumns = [...columns.entries()]
    .filter(([key]) => /^time\d+$/.test(key))
    .map(([, col]) => col)
    .sort((a, b) => a - b);

  const rows: ParsedRow[] = [];
  const errors: RowError[] = [];

  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const value = (key: string) => row.getCell(columns.get(key)!).value;

    const empCode = cellText(value('empcode'));
    const name = columns.has('name') ? cellText(value('name')) : '';
    if (!empCode) {
      if (name) errors.push({ row: r, message: `${name}: no employee code` });
      continue;
    }

    const date = toIsoDate(value('date'));
    if (!date) {
      errors.push({ row: r, message: `${empCode}: invalid or missing date` });
      continue;
    }

    const punches: string[] = [];
    let badPunch = '';
    for (const col of timeColumns) {
      const cell = row.getCell(col).value;
      if (!cellText(cell)) continue;
      const minutes = toMinutes(cell);
      if (minutes === null || minutes >= 1440) {
        badPunch = cellText(cell);
        break;
      }
      const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
      const mm = String(minutes % 60).padStart(2, '0');
      punches.push(`${hh}:${mm}`);
    }
    if (badPunch) {
      errors.push({
        row: r,
        message: `${empCode}: invalid punch time "${badPunch}"`,
      });
      continue;
    }

    const workMinutes = toMinutes(value('work'));
    const breakMinutes = toMinutes(value('break'));
    if (
      workMinutes === null ||
      breakMinutes === null ||
      workMinutes > 1440 ||
      breakMinutes > 1440
    ) {
      errors.push({
        row: r,
        message: `${empCode}: invalid or missing Work / Break value`,
      });
      continue;
    }

    rows.push({
      rowNumber: r,
      empCode,
      name,
      date,
      punches,
      workMinutes,
      breakMinutes,
      breakCount: countBreaks(punches.length),
    });
  }

  if (!rows.length && !errors.length) {
    throw new AttendanceFormatError('The report has no attendance rows.');
  }

  return { rows, errors };
}
