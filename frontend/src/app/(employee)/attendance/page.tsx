'use client';

import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageLoader } from '@/components/ui/spinner';
import { formatDate, todayIst } from '@/lib/utils';
import { PERIODS, formatMinutes, periodRange, shiftAnchor, type Period } from '@/lib/attendance';
import { HoursChart } from '@/components/attendance/hours-chart';
import {
  fetchMyAttendance,
  firstIn,
  lastOut,
  sessions,
  type AttendanceReport,
} from '@/components/attendance/my-attendance';

const inputClass = 'rounded-lg border border-border px-3 py-2 text-sm bg-white';

export default function MyAttendancePage() {
  const [period, setPeriod] = useState<Period>('monthly');
  const [anchor, setAnchor] = useState(() => todayIst());
  const [custom, setCustom] = useState(() => periodRange('monthly', todayIst()));
  const [report, setReport] = useState<AttendanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { from, to } = period === 'custom' ? custom : periodRange(period, anchor);
  const rangeError =
    !from || !to ? 'Choose both dates.' : from > to ? '"From" must not be after "To".' : '';

  useEffect(() => {
    if (rangeError) {
      setReport(null);
      setLoading(false);
      return;
    }
    let stale = false;
    setLoading(true);
    setError('');
    fetchMyAttendance(from, to)
      .then((data) => !stale && setReport(data))
      .catch((err: Error) => {
        if (stale) return;
        setReport(null);
        setError(err.message || 'Could not load your attendance');
      })
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
  }, [from, to, rangeError]);

  const s = report?.summary;
  const stats = s && [
    { label: 'Working days', value: s.working_days },
    { label: 'Total working hours', value: formatMinutes(s.total_work_minutes) },
    { label: 'Average working hours / day', value: formatMinutes(s.avg_work_minutes) },
    { label: 'Total break hours', value: formatMinutes(s.total_break_minutes) },
    { label: 'Average break hours / day', value: formatMinutes(s.avg_break_minutes) },
    { label: 'Total breaks taken', value: s.total_breaks },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">My Attendance</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Uploaded by HR from the attendance machine. If something looks wrong, contact HR.
        </p>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2">
          {PERIODS.map((p) => (
            <Button
              key={p.key}
              size="sm"
              variant={period === p.key ? 'primary' : 'secondary'}
              aria-pressed={period === p.key}
              onClick={() => {
                if (p.key === 'custom' && period !== 'custom') setCustom({ from, to });
                setPeriod(p.key);
              }}
            >
              {p.label}
            </Button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-text-secondary">
          {period === 'custom' ? (
            (['from', 'to'] as const).map((field) => (
              <label key={field}>
                {field === 'from' ? 'From' : 'To'}{' '}
                <input
                  type="date"
                  className={inputClass}
                  value={custom[field]}
                  onChange={(e) => setCustom((c) => ({ ...c, [field]: e.target.value }))}
                />
              </label>
            ))
          ) : (
            <>
              <Button size="sm" variant="secondary" aria-label="Previous period" onClick={() => setAnchor(shiftAnchor(period, anchor, -1))}>
                ‹
              </Button>
              <input
                type="date"
                aria-label="Any date in the period"
                className={inputClass}
                value={anchor}
                onChange={(e) => e.target.value && setAnchor(e.target.value)}
              />
              <Button size="sm" variant="secondary" aria-label="Next period" onClick={() => setAnchor(shiftAnchor(period, anchor, 1))}>
                ›
              </Button>
              <span className="font-medium text-text-primary">
                {formatDate(from)} – {formatDate(to)}
              </span>
            </>
          )}
        </div>
      </Card>

      {(rangeError || error) && (
        <div role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {rangeError || error}
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : (
        report &&
        stats &&
        (report.records.length === 0 ? (
          <Card>
            <EmptyState
              title="No attendance for this period"
              description="Try the arrows or another period. New data appears after HR uploads it."
            />
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {stats.map((stat) => (
                <Card key={stat.label}>
                  <p className="text-sm text-text-secondary">{stat.label}</p>
                  <p className="mt-1 text-3xl font-bold text-text-primary">{stat.value}</p>
                </Card>
              ))}
            </div>

            {report.summary.missing_punch_days > 0 && (
              <p className="rounded-lg border border-[#fcd34d] bg-[#fef3c7] px-4 py-3 text-sm text-[#92400e]">
                {report.summary.missing_punch_days} day(s) have a missing punch, so their hours may be
                lower than actual.
              </p>
            )}

            <HoursChart records={report.records} />

            <Card className="overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-neutral-bg text-left text-text-secondary">
                      {['Date', 'First in', 'Last out', 'In – Out sessions', 'Working', 'Break', 'Breaks'].map((h) => (
                        <th key={h} className="px-4 py-3 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-text-primary">
                    {[...report.records].reverse().map((r) => (
                      <tr key={r.attendance_date} className="hover:bg-gray-50">
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="font-medium">{formatDate(r.attendance_date)}</span>
                          <span className="block text-xs text-text-secondary">
                            {format(parseISO(r.attendance_date), 'EEEE')}
                          </span>
                        </td>
                        <td className="px-4 py-3">{firstIn(r)}</td>
                        <td className="px-4 py-3">{lastOut(r)}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {sessions(r.punches).map((p, i) => (
                              <span key={i} className="whitespace-nowrap rounded-md bg-neutral-bg px-2 py-0.5 text-xs">
                                {p.in} – {p.out ?? '?'}
                              </span>
                            ))}
                            {r.missing_punch && (
                              <span className="rounded-full bg-[#fee2e2] px-2 py-0.5 text-xs font-medium text-[#991b1b]">
                                Missing punch
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium">{formatMinutes(r.work_minutes)}</td>
                        <td className="px-4 py-3">{formatMinutes(r.break_minutes)}</td>
                        <td className="px-4 py-3">{r.break_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ))
      )}
    </div>
  );
}
