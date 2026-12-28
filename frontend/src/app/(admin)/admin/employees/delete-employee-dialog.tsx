'use client';

import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';

export function DeleteEmployeeDialog({
  employee,
  onClose,
  onDeleted,
}: {
  employee: { id: string; name: string; gmail: string };
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post(`/admin/users/${employee.id}/delete`, { password });
      onDeleted();
    } catch (err) {
      setError((err as ApiError).message || 'Delete failed');
      setPassword('');
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-employee-title"
        className="w-full max-w-md rounded-xl border border-border bg-card-bg p-6 shadow-lg"
      >
        <h2 id="delete-employee-title" className="text-lg font-semibold text-text-primary">
          Delete {employee.name}?
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          {employee.gmail} will no longer be able to sign in and will be removed
          from the employee list. Pending leave requests are cancelled. Leave,
          payroll and attendance history is kept.
        </p>
        <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium text-text-primary">
            Enter your admin password to confirm
            <input
              type="password"
              required
              autoFocus
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm"
            />
          </label>
          {error && (
            <div role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={busy} disabled={busy || !password}>
              Delete Employee
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
