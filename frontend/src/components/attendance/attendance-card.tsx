'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { formatMinutes, periodRange } from '@/lib/attendance';
import { formatDate, todayIst } from '@/lib/utils';
import {
  fetchMyAttendance,
  firstIn,
  lastOut,
  type AttendanceReport,
} from './my-attendance';

/** Dashboard summary: this month and the latest day on record. */
export function AttendanceCard() {
  const [report, setReport] = useState<AttendanceReport | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const { from, to } = periodRange('monthly', todayIst());
    fetchMyAttendance(from, to)
      .then(setReport)
      .catch(() => setFailed(true));
  }, []);

  const latest = report?.records[report.records.length - 1];

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">
          Attendance this month
        </h2>
        <Link href="/attendance" className="text-sm text-accent hover:underline">
          View full report →
        </Link>
      </div>
      <Card>
        {!report ? (
          <p className="text-sm text-text-secondary">
            {failed ? 'Could not load your attendance.' : 'Loading attendance…'}
          </p>
        ) : !latest ? (
          <p className="text-sm text-text-secondary">
            Nothing uploaded for this month yet. Earlier months are in the full report.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                ['Working days', report.summary.working_days],
                ['Working hours', formatMinutes(report.summary.total_work_minutes)],
                ['Average per day', formatMinutes(report.summary.avg_work_minutes)],
                ['Break hours', formatMinutes(report.summary.total_break_minutes)],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-sm text-text-secondary">{label}</p>
                  <p className="mt-1 text-2xl font-bold text-text-primary">{value}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-border pt-3 text-sm text-text-secondary">
              Latest: <span className="font-medium text-text-primary">{formatDate(latest.attendance_date)}</span>
              {' · '}In {firstIn(latest)} · Out {lastOut(latest)} · Worked {formatMinutes(latest.work_minutes)}
              {latest.missing_punch && ' · Missing punch'}
            </p>
          </>
        )}
      </Card>
    </section>
  );
}
