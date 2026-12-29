'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api, ApiError } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils';

interface ImportResult {
  file_name: string;
  total_rows: number;
  inserted: number;
  updated: number;
  duplicate_rows: number;
  dates: string[];
  matched_by_name: {
    emp_code: string;
    name: string;
    employee: string;
    employee_code: string;
  }[];
  skipped: { emp_code: string; name: string }[];
  errors: { row: number; message: string }[];
}

export default function AttendanceImportPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const form = new FormData();
      form.append('file', file);
      setResult(await api.upload<ImportResult>('/admin/attendance/import', form));
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError((err as ApiError).message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-text-primary">Attendance Import</h1>
      <p className="mt-1 text-sm text-text-secondary">
        Upload the Daily Presentism Report (.xlsx). Rows are matched to
        employees by Employee Code, or by the code&apos;s ending number together
        with the name; others are skipped. Importing a date
        again updates the existing records.
      </p>

      <Card className="mt-6">
        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx"
            aria-label="Attendance report file"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="flex-1 text-sm text-text-primary"
          />
          <Button type="submit" isLoading={busy} disabled={!file || busy}>
            Import
          </Button>
        </form>
        {error && (
          <div role="alert" className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}
      </Card>

      {result && (
        <Card className="mt-6">
          <h2 className="text-lg font-semibold text-text-primary">
            Import finished: {result.file_name}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            {result.total_rows} rows read
            {result.dates.length > 0 &&
              ` · imported dates: ${result.dates.map((d) => formatDate(d)).join(', ')}`}
          </p>
          <ul className="mt-3 text-sm text-text-primary">
            <li>{result.inserted} records added</li>
            <li>{result.updated} records updated</li>
            <li>{result.skipped.length} unmatched employees skipped</li>
            {result.duplicate_rows > 0 && (
              <li>{result.duplicate_rows} repeated rows in the file (last one used)</li>
            )}
            {result.errors.length > 0 && (
              <li>{result.errors.length} rows with problems</li>
            )}
          </ul>

          {result.errors.length > 0 && (
            <div className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
              {result.errors.map((e) => (
                <p key={`${e.row}-${e.message}`}>
                  Row {e.row}: {e.message}
                </p>
              ))}
            </div>
          )}

          {result.matched_by_name.length > 0 && (
            <div className="mt-4 text-sm">
              <p className="font-medium text-text-primary">
                Matched by number and name — please check
              </p>
              <ul className="mt-2 text-text-secondary">
                {result.matched_by_name.map((m) => (
                  <li key={m.emp_code}>
                    {m.emp_code} {m.name} → {m.employee} ({m.employee_code})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.skipped.length > 0 && (
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-medium text-text-primary">
                Skipped employees
              </summary>
              <ul className="mt-2 text-text-secondary">
                {result.skipped.map((s) => (
                  <li key={s.emp_code}>
                    {s.emp_code}
                    {s.name && ` — ${s.name}`}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <Link
            href="/admin/employees"
            className="mt-4 inline-block text-sm font-medium text-accent hover:underline"
          >
            View employee attendance reports
          </Link>
        </Card>
      )}
    </div>
  );
}
