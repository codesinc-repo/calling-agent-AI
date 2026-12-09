'use client';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { ApiError, EmptyState } from '@/components/UiStates';
import { api, type BookingRow } from '@/lib/api';

const FILTERS: { key: 'all' | 'scheduled' | 'completed' | 'cancelled'; label: string }[] = [
  { key: 'all',       label: 'All' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function BookingsPage() {
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'completed' | 'cancelled'>('all');
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .getBookings(filter)
      .then((r) => setBookings(r.bookings))
      .catch((e) => setError(String(e.message ?? e)))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const cancel = async (id: string) => {
    if (!confirm('Cancel this booking? The customer will not be notified automatically.')) return;
    setSaving(id);
    try {
      await api.updateBooking(id, { status: 'cancelled' });
      await load();
    } catch (e) {
      alert(String(e));
    } finally {
      setSaving(null);
    }
  };

  const markCompleted = async (id: string) => {
    setSaving(id);
    try {
      await api.updateBooking(id, { status: 'completed' });
      await load();
    } catch (e) {
      alert(String(e));
    } finally {
      setSaving(null);
    }
  };

  const exportCsv = () => {
    const header = ['name', 'phone', 'address', 'problem', 'scheduled_for', 'status', 'confirmation'];
    const rows = bookings.map((b) => [
      b.customerName,
      b.customerPhone,
      b.address,
      b.problem,
      b.scheduledFor,
      b.status,
      b.confirmationId ?? '',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ringhand-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader title="Bookings" subtitle={`${bookings.length} bookings`} />
      <div className="px-4 md:px-[30px] pt-6 pb-16 max-w-[1120px]">
        <div className="flex flex-col md:flex-row md:items-center gap-3 mb-4">
          <div className="flex gap-1.5 flex-wrap">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold border ${
                  filter === f.key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-ink border-line hover:bg-slate-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <button
            onClick={exportCsv}
            disabled={bookings.length === 0}
            className="md:ml-auto bg-white border border-line text-ink font-semibold rounded-[10px] px-4 py-2 text-sm disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>

        {error && <ApiError message={error} onRetry={load} />}

        {!error && !loading && bookings.length === 0 && (
          <EmptyState title="No bookings yet" hint="Bookings created by the agent will appear here." />
        )}

        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[92px] bg-slate-100 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {bookings.map((b) => {
              const when = new Date(b.scheduledFor);
              const past = when.getTime() < Date.now();
              return (
                <div
                  key={b.id}
                  className={`bg-white border border-line rounded-xl p-4 grid md:grid-cols-[1fr_auto_auto] gap-4 items-center ${
                    b.status === 'cancelled' ? 'opacity-60' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[15.5px]">{b.customerName}</span>
                      <span className="text-muted text-[13px]">{b.customerPhone}</span>
                      {b.isEmergency && (
                        <span className="bg-brand-red-soft text-[#c02a2f] text-[11px] display uppercase font-bold px-2 py-0.5 rounded">
                          Emergency
                        </span>
                      )}
                      <StatusBadge status={b.status} />
                    </div>
                    <div className="text-muted text-[13.5px] mt-0.5">
                      {b.problem} · {b.address}
                    </div>
                  </div>
                  <div className="text-right md:text-left">
                    <div className="display text-[15px] font-bold">
                      {when.toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                    <div className="text-muted text-[13px]">
                      {when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                      {past && <span className="ml-1 text-[11px]">(past)</span>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {b.status === 'scheduled' && !past && (
                      <button
                        disabled={saving === b.id}
                        onClick={() => cancel(b.id)}
                        className="text-[#c02a2f] border border-brand-red rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-brand-red-soft disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    )}
                    {b.status === 'scheduled' && past && (
                      <button
                        disabled={saving === b.id}
                        onClick={() => markCompleted(b.id)}
                        className="text-[#0c7a3c] border border-brand-green rounded-lg px-3 py-1.5 text-sm font-semibold hover:bg-brand-green-soft disabled:opacity-50"
                      >
                        Mark done
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function StatusBadge({ status }: { status: BookingRow['status'] }) {
  const styles: Record<BookingRow['status'], string> = {
    scheduled: 'bg-brand-blue-soft text-[#2a52c0]',
    completed: 'bg-brand-green-soft text-[#0c7a3c]',
    cancelled: 'bg-slate-100 text-muted',
  };
  return (
    <span
      className={`text-[11px] display uppercase font-bold px-2 py-0.5 rounded ${styles[status]}`}
    >
      {status}
    </span>
  );
}
