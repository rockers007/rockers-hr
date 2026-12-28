import {
  addDays,
  addMonths,
  addQuarters,
  addWeeks,
  addYears,
  endOfMonth,
  endOfQuarter,
  endOfWeek,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
} from 'date-fns';

export const PERIODS = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'quarterly', label: 'Quarterly' },
  { key: 'yearly', label: 'Yearly' },
  { key: 'custom', label: 'Custom' },
] as const;

export type Period = (typeof PERIODS)[number]['key'];

export const toIso = (date: Date) => format(date, 'yyyy-MM-dd');

/** Calendar range containing `anchor`. Weeks run Monday to Sunday. */
export function periodRange(period: Exclude<Period, 'custom'>, anchor: string) {
  const d = parseISO(anchor);
  const week = { weekStartsOn: 1 as const };
  const [from, to] = {
    daily: [d, d],
    weekly: [startOfWeek(d, week), endOfWeek(d, week)],
    monthly: [startOfMonth(d), endOfMonth(d)],
    quarterly: [startOfQuarter(d), endOfQuarter(d)],
    yearly: [startOfYear(d), endOfYear(d)],
  }[period];
  return { from: toIso(from), to: toIso(to) };
}

export function shiftAnchor(
  period: Exclude<Period, 'custom'>,
  anchor: string,
  step: 1 | -1,
) {
  const add = {
    daily: addDays,
    weekly: addWeeks,
    monthly: addMonths,
    quarterly: addQuarters,
    yearly: addYears,
  }[period];
  return toIso(add(parseISO(anchor), step));
}

/** 541 → "9:01" */
export function formatMinutes(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}
