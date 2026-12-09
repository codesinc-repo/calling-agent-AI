'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { TopBar } from '@/components/TopBar';
import { CallTicket } from '@/components/CallTicket';
import { CallModal } from '@/components/CallModal';
import { ApiError } from '@/components/UiStates';
import { Icon } from '@/components/ui/Icon';
import { api, type CallRow, type Outcome } from '@/lib/api';

type FilterKey = 'all' | Outcome;

const FILTERS: { key: FilterKey; label: string; tone: string }[] = [
  { key: 'all',         label: 'All',         tone: 'bg-ink-900' },
  { key: 'booked',      label: 'Booked',      tone: 'bg-status-success' },
  { key: 'emergency',   label: 'Emergency',   tone: 'bg-status-danger' },
  { key: 'transferred', label: 'Transferred', tone: 'bg-status-info' },
  { key: 'message',     label: 'Message',     tone: 'bg-ember' },
];

export default function CallsPage() {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [calls, setCalls] = useState<CallRow[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback((f: FilterKey) => {
    setLoading(true);
    setError(null);
    api
      .getCalls(f)
      .then((r) => setCalls(r.calls))
      .catch((e) => setError(String(e.message ?? e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load(filter);
  }, [filter, load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return calls;
    return calls.filter(
      (c) =>
        c.who.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.snippet.toLowerCase().includes(q),
    );
  }, [calls, query]);

  // Per-outcome counts for filter chips.
  const counts = useMemo(() => {
    const m = new Map<FilterKey, number>();
    m.set('all', calls.length);
    for (const c of calls) m.set(c.outcome, (m.get(c.outcome) ?? 0) + 1);
    return m;
  }, [calls]);

  return (
    <>
      <TopBar
        title="Calls"
        subtitle="Every conversation your AI receptionist handled."
      />

      <div className="px-6 md:px-9 pt-6 pb-16 max-w-[1280px]">
        {/* Filter bar */}
        <div className="flex flex-col md:flex-row md:items-center gap-3 mb-5">
          <div className="flex gap-1.5 flex-wrap">
            {FILTERS.map((f) => {
              const on = filter === f.key;
              const count = counts.get(f.key) ?? 0;
              return (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-[13px] font-semibold border transition-all ${
                    on
                      ? 'bg-ink-950 text-white border-ink-950 shadow-sm'
                      : 'bg-surface text-ink border-line hover:border-ink-200 hover:bg-ink-50'
                  }`}
                >
                  {f.key !== 'all' && (
                    <span className={`w-1.5 h-1.5 rounded-full ${f.tone}`} />
                  )}
                  {f.label}
                  {count > 0 && (
                    <span
                      className={`tabular text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                        on
                          ? 'bg-white/15 text-white'
                          : 'bg-ink-100 text-ink-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="md:ml-auto relative md:w-[320px]">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400">
              <SearchIcon />
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search caller, phone, or snippet…"
              className="input pl-9"
            />
          </div>
        </div>

        {error && <ApiError message={error} onRetry={() => load(filter)} />}

        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-[88px] bg-ink-100 animate-pulse rounded-card" />
            ))}
          </div>
        ) : !error && visible.length === 0 ? (
          <EmptyCalls filter={filter} query={query} />
        ) : (
          <div className="flex flex-col gap-2.5 animate-fade-in-up">
            {visible.map((c) => (
              <CallTicket key={c.id} row={c} onOpen={() => setOpenId(c.id)} />
            ))}
          </div>
        )}
      </div>

      <CallModal callId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function EmptyCalls({ filter, query }: { filter: FilterKey; query: string }) {
  const hasFilter = filter !== 'all' || query.trim().length > 0;
  return (
    <div className="card p-10 text-center">
      <div className="mx-auto w-14 h-14 rounded-full bg-ember-soft grid place-items-center mb-4">
        <Icon.Phone className="text-ember" size={22} />
      </div>
      <h3 className="text-headline text-ink">
        {hasFilter ? 'No matching calls' : 'No calls yet'}
      </h3>
      <p className="text-ink-500 text-[13.5px] mt-1 max-w-md mx-auto">
        {hasFilter
          ? 'Try clearing your search or picking a different filter.'
          : 'Your first customer call will appear here automatically the moment your AI receptionist picks up.'}
      </p>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="9" cy="9" r="6" />
      <path d="m17 17-3.5-3.5" />
    </svg>
  );
}
