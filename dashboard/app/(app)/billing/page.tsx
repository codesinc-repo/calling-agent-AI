'use client';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { ApiError } from '@/components/UiStates';
import { api, type BillingInfo } from '@/lib/api';

const PLANS = [
  { id: 'trial',   name: 'Trial',    price: 0,   includedMin: 50,   blurb: 'Kick the tires. 14 days.' },
  { id: 'starter', name: 'Starter',  price: 199, includedMin: 500,  blurb: 'Solo contractor. ~150 calls/mo.' },
  { id: 'pro',     name: 'Pro',      price: 399, includedMin: 1500, blurb: 'HCP/Jobber integration + priority.' },
];

export default function BillingPage() {
  const [info, setInfo] = useState<BillingInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api
      .getBilling()
      .then(setInfo)
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader title="Billing" subtitle="Plan, usage, and invoices." />
      <div className="px-4 md:px-[30px] pt-6 pb-16 max-w-[1120px]">
        {error && <ApiError message={error} onRetry={load} />}
        {!info && !error && <div className="h-40 bg-slate-100 animate-pulse rounded-card" />}

        {info && (
          <div className="space-y-6">
            <section className="bg-white border border-line rounded-card p-6">
              <div className="display text-[13px] uppercase tracking-[.09em] text-muted font-semibold">
                Current plan
              </div>
              <div className="flex items-baseline gap-3 mt-1">
                <div className="display text-[28px] font-bold">{info.plan.name}</div>
                <div className="text-muted">
                  ${info.plan.priceMonthly}/mo · {info.plan.includedMin} min included · $
                  {info.plan.overagePerMin.toFixed(2)}/min overage
                </div>
              </div>

              <div className="mt-5">
                <UsageBar used={info.usage.usedMin} total={info.plan.includedMin} />
                <div className="flex justify-between mt-2 text-[13px] text-muted">
                  <span>
                    <b className="text-ink">{info.usage.usedMin.toFixed(1)} min</b> used this month
                  </span>
                  <span>
                    {info.usage.remainingMin > 0
                      ? `${info.usage.remainingMin.toFixed(1)} min remaining`
                      : `${info.usage.overageMin.toFixed(1)} min overage`}
                  </span>
                </div>
              </div>

              <div className="text-[13px] text-muted mt-3">
                {info.usage.callsThisMonth} calls handled this month.
              </div>
            </section>

            <section>
              <div className="display text-[18px] font-bold mb-3">Change plan</div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {PLANS.map((p) => {
                  const current = info.plan.id === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`bg-white border rounded-card p-5 ${
                        current ? 'border-amber ring-2 ring-amber' : 'border-line'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="display text-[18px] font-bold">{p.name}</div>
                        {current && (
                          <span className="text-[11px] display uppercase font-bold text-amber-ink bg-[#fff1e3] px-2 py-0.5 rounded">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="display text-[28px] font-bold mt-1">
                        ${p.price}
                        <span className="text-muted font-normal text-base">/mo</span>
                      </div>
                      <div className="text-muted text-[13px] mt-1">{p.blurb}</div>
                      <div className="text-[13px] mt-3">
                        <b>{p.includedMin}</b> min included
                      </div>
                      <button
                        disabled={current}
                        className="mt-4 w-full bg-slate-900 text-white font-semibold rounded-lg py-2 text-sm disabled:opacity-40"
                        onClick={() => alert('Stripe checkout is a Phase 3 build — not wired yet.')}
                      >
                        {current ? 'Current plan' : `Switch to ${p.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="bg-white border border-line rounded-card p-6">
              <div className="display text-[18px] font-bold mb-3">Invoices</div>
              {info.invoices.length === 0 ? (
                <div className="text-muted text-sm">
                  No invoices yet. Stripe billing wires up in Phase 3 — see the master plan.
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Real invoice rows go here in Phase 3. */}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}

function UsageBar({ used, total }: { used: number; total: number }) {
  const pct = Math.min(100, total > 0 ? (used / total) * 100 : 0);
  const over = used > total;
  return (
    <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
      <div
        className={`h-full ${over ? 'bg-brand-red' : 'bg-amber'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
