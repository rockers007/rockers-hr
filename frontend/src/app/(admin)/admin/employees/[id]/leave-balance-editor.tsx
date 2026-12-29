'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { LeaveBalance } from '@/lib/types';

export type AdminLeaveBalance = LeaveBalance & { default_days: number };

/** Edits the yearly leave count of each leave type for one employee. */
export function LeaveBalanceEditor({
  userId,
  balances,
  onSaved,
  onCancel,
}: {
  userId: string;
  balances: AdminLeaveBalance[];
  onSaved: (balances: AdminLeaveBalance[]) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(balances.map((b) => [b.leave_type.id, String(b.total_days)])),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const changed = balances
        .filter((b) => Number(values[b.leave_type.id]) !== b.total_days)
        .map((b) => ({
          leave_type_id: b.leave_type.id,
          total_days: Number(values[b.leave_type.id]),
        }));
      if (changed.length === 0) {
        onCancel();
        return;
      }
      onSaved(
        await api.patch<AdminLeaveBalance[]>(`/admin/users/${userId}/leave-balances`, {
          year: balances[0].year,
          balances: changed,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save leave counts.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <form onSubmit={save}>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {balances.map((b) => (
            <label key={b.leave_type.id} className="block">
              <span className="text-sm font-medium text-text-primary">{b.leave_type.label}</span>
              <input
                type="number"
                required
                step="0.5"
                min={b.used_days + b.pending_days}
                max={365}
                value={values[b.leave_type.id]}
                onChange={(e) => setValues({ ...values, [b.leave_type.id]: e.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
              <span className="text-xs text-text-secondary">
                Master default: {b.default_days} · Used: {b.used_days} · Pending: {b.pending_days}
              </span>
            </label>
          ))}
        </div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
