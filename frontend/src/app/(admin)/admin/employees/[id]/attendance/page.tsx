'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageLoader } from '@/components/ui/spinner';
import { formatDate } from '@/lib/utils';
import {
  PERIODS,
  formatMinutes,
  periodRange,
  shiftAnchor,
  toIso,
  type Period,
} from '@/lib/attendance';

interface Report {
  employee: { id: string; name: string; emp_number: string | null };
  summary: {
    working_days: number;
    total_work_minutes: number;
    total_break_minutes: number;
    total_breaks: number;
    avg_work_minutes: number;
    avg_break_minutes: number;
    missing_punch_days: number;
  };
  records: {
    attendance_date: string;
    emp_code: string;
    punches: string[];
    work_minutes: number;
    break_minutes: number;
    break_count: number;
    missing_punch: boolean;
  }[];
}

const inputClass = 'rounded-lg border border-border px-3 py-2 text-sm bg-white';

export default function EmployeeAttendancePage() {
  const { id } = useParams<{ id: string }>();
  const [period, setPeriod] = useState<Period>('monthly');
  const [anchor, setAnchor] = useState(() => toIso(new Date()));
  const [custom, setCustom] = useState(() => periodRange('monthly', toIso(new Date())));
  const [report, setReport] = useState<Report | null>(null);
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
    api
      .get<Report>(`/admin/users/${id}/attendance?from=${from}&to=${to}`)
      .then((data) => !stale && setReport(data))
      .catch((err: ApiError) => {
        if (stale) return;
        setReport(null);
        setError(err.message || 'Could not load attendance');
      })
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
  }, [id, from, to, rangeError]);

  const s = report?.summary;
  const stats = s && [
    ['Total working days', s.working_days],
    ['Total working hours', formatMinutes(s.total_work_minutes)],
    ['Total break hours', formatMinutes(s.total_break_minutes)],
    ['Total breaks taken', s.total_breaks],
    ['Average daily working hours', formatMinutes(s.avg_work_minutes)],
    ['Average daily break hours', formatMinutes(s.avg_break_minutes)],
  ];

  return (
    <div>
      <Link href="/admin/employees" className="text-sm text-accent hover:underline">
        ← All employees
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-text-primary">Attendance Report</h1>
      {report && (
        <p className="mt-1 text-sm text-text-secondary">
          {report.employee.name} · Employee Code:{' '}
          {report.employee.emp_number ?? 'not set (imports cannot match this employee)'}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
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
          <>
            <label>
              From Date{' '}
              <input
                type="date"
                className={inputClass}
                value={custom.from}
                onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
              />
            </label>
            <label>
              To Date{' '}
              <input
                type="date"
                className={inputClass}
                value={custom.to}
                onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
              />
            </label>
          </>
        ) : (
          <>
            <Button
              size="sm"
              variant="secondary"
              aria-label="Previous period"
              onClick={() => setAnchor(shiftAnchor(period, anchor, -1))}
            >
              ‹
            </Button>
            <input
              type="date"
              aria-label="Any date in the period"
              className={inputClass}
              value={anchor}
              onChange={(e) => e.target.value && setAnchor(e.target.value)}
            />
            <Button
              size="sm"
              variant="secondary"
              aria-label="Next period"
              onClick={() => setAnchor(shiftAnchor(period, anchor, 1))}
            >
              ›
            </Button>
            <span>
              {formatDate(from)} – {formatDate(to)}
            </span>
          </>
        )}
      </div>

      {(rangeError || error) && (
        <div role="alert" className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {rangeError || error}
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : (
        report &&
        stats && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {stats.map(([label, value]) => (
                <Card key={label}>
                  <p className="text-sm text-text-secondary">{label}</p>
                  <p className="mt-1 text-2xl font-semibold text-text-primary">{value}</p>
                </Card>
              ))}
            </div>

            {report.summary.missing_punch_days > 0 && (
              <p className="mt-3 text-sm text-text-secondary">
                {report.summary.missing_punch_days} day(s) have a missing punch, so
                their hours may be understated.
              </p>
            )}

            <Card className="mt-6 overflow-hidden p-0">
              {report.records.length === 0 ? (
                <EmptyState
                  title="No attendance records"
                  description="Nothing has been imported for this period."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-neutral-bg text-left text-text-secondary">
                        {['Date', 'Employee Code', 'Punches', 'Working hours', 'Break hours', 'Breaks'].map(
                          (h) => (
                            <th key={h} className="px-4 py-3 font-medium">
                              {h}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-text-primary">
                      {report.records.map((r) => (
                        <tr key={r.attendance_date}>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {formatDate(r.attendance_date)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">{r.emp_code}</td>
                          <td className="px-4 py-3 text-text-secondary">
                            {r.punches.join(', ') || '-'}
                            {r.missing_punch && (
                              <span className="ml-2 rounded-full bg-[#fee2e2] px-2 py-0.5 text-xs font-medium text-[#991b1b]">
                                Missing punch
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">{formatMinutes(r.work_minutes)}</td>
                          <td className="px-4 py-3">{formatMinutes(r.break_minutes)}</td>
                          <td className="px-4 py-3">{r.break_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )
      )}
    </div>
  );
}
