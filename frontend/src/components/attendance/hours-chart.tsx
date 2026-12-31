'use client';

import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Card } from '@/components/ui/card';
import { formatMinutes } from '@/lib/attendance';
import type { AttendanceDay } from './my-attendance';

const WORK = '#2a78d6';
const BREAK = '#eb6834';
const HEIGHT = 180;

/** Stacked work + break time, one bar per day (per month for long ranges). */
export function HoursChart({ records }: { records: AttendanceDay[] }) {
  const [active, setActive] = useState<number | null>(null);
  const byMonth = records.length > 62;

  const groups = new Map<string, { label: string; title: string; work: number; rest: number }>();
  for (const r of records) {
    const date = parseISO(r.attendance_date);
    const key = byMonth ? r.attendance_date.slice(0, 7) : r.attendance_date;
    const group = groups.get(key) ?? {
      label: format(date, byMonth ? 'MMM' : 'd'),
      title: format(date, byMonth ? 'MMMM yyyy' : 'EEE, dd/MM/yyyy'),
      work: 0,
      rest: 0,
    };
    group.work += r.work_minutes;
    group.rest += r.break_minutes;
    groups.set(key, group);
  }
  const bars = [...groups.values()];
  const max = Math.max(1, ...bars.map((b) => b.work + b.rest));
  const step = byMonth ? 3000 : 120; // gridline spacing in minutes
  const top = Math.ceil(max / step) * step;
  const lines = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const shown = active === null ? null : bars[active];

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-text-primary">
          Hours per {byMonth ? 'month' : 'day'}
        </h2>
        <div className="flex gap-4 text-xs text-text-secondary">
          {[['Working', WORK], ['Break', BREAK]].map(([name, color]) => (
            <span key={name} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />
              {name}
            </span>
          ))}
        </div>
      </div>

      <p className="mt-2 h-5 text-sm text-text-secondary" aria-live="polite">
        {shown
          ? `${shown.title}: ${formatMinutes(shown.work)} working, ${formatMinutes(shown.rest)} break`
          : 'Point at a bar for details.'}
      </p>

      <div className="mt-3 flex gap-2">
        <div className="relative w-8 text-right text-xs text-text-secondary" style={{ height: HEIGHT }}>
          {lines.map((m) => (
            <span key={m} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(m / top) * 100}%` }}>
              {m / 60}h
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height: HEIGHT }}>
            {lines.map((m) => (
              <div key={m} className="absolute w-full border-t border-gray-100" style={{ bottom: `${(m / top) * 100}%` }} />
            ))}
            <div className="relative flex h-full items-end gap-0.5">
              {bars.map((b, i) => (
                <button
                  key={b.title}
                  type="button"
                  aria-label={`${b.title}: ${formatMinutes(b.work)} working, ${formatMinutes(b.rest)} break`}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-0.5 rounded hover:bg-gray-50"
                >
                  {b.rest > 0 && (
                    <span className="w-full max-w-6 rounded-t" style={{ height: `${(b.rest / top) * 100}%`, backgroundColor: BREAK }} />
                  )}
                  <span
                    className={`w-full max-w-6 ${b.rest > 0 ? '' : 'rounded-t'}`}
                    style={{ height: `${(b.work / top) * 100}%`, backgroundColor: WORK }}
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="mt-1 flex gap-0.5 text-center text-[10px] text-text-secondary">
            {bars.map((b) => (
              <span key={b.title} className="min-w-0 flex-1">
                {b.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
