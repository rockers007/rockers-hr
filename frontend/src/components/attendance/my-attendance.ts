import { api } from '@/lib/api';

export interface AttendanceDay {
  attendance_date: string;
  punches: string[];
  work_minutes: number;
  break_minutes: number;
  break_count: number;
  missing_punch: boolean;
}

export interface AttendanceReport {
  employee: { name: string; emp_number: string | null };
  summary: {
    working_days: number;
    total_work_minutes: number;
    total_break_minutes: number;
    total_breaks: number;
    avg_work_minutes: number;
    avg_break_minutes: number;
    missing_punch_days: number;
  };
  records: AttendanceDay[];
}

/** The server only ever returns the signed-in employee's records. */
export const fetchMyAttendance = (from: string, to: string) =>
  api.get<AttendanceReport>(`/attendance/me?from=${from}&to=${to}`);

/** Punches alternate in, out, in, out. */
export function sessions(punches: string[]) {
  const pairs: { in: string; out: string | null }[] = [];
  for (let i = 0; i < punches.length; i += 2) {
    pairs.push({ in: punches[i], out: punches[i + 1] ?? null });
  }
  return pairs;
}

export const firstIn = (day: AttendanceDay) => day.punches[0] ?? '-';

export const lastOut = (day: AttendanceDay) =>
  day.punches.length && !day.missing_punch ? day.punches[day.punches.length - 1] : '-';
