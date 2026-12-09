'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { TopBar } from '@/components/TopBar';
import { AIPulse } from '@/components/AIPulse';
import { ActivityTimeline } from '@/components/ActivityTimeline';
import { MetricTile } from '@/components/MetricTile';
import { CallTicket } from '@/components/CallTicket';
import { CallModal } from '@/components/CallModal';
import { ApiError, Skeleton } from '@/components/UiStates';
import { Icon } from '@/components/ui/Icon';
import { useUser } from '@clerk/nextjs';
import { api, type SummaryResponse } from '@/lib/api';

export default function OverviewPage() {
  const { user } = useUser();
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openCallId, setOpenCallId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .getSummary()
      .then(setSummary)
      .catch((e) => setError(String(e.message ?? e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  const listenToRecent = () => {
    const first = summary?.recentCalls[0];
    if (first) setOpenCallId(first.id);
  };

  const firstName =
    summary?.business.name ??
    user?.firstName ??
    user?.fullName?.split(' ')[0] ??
    'there';

  const aiOnline = !!summary?.business.aiNumber;

  return (
    <>
      <TopBar
        greetingName={firstName}
        subtitle={
          summary
            ? `Your ${summary.business.trade} receptionist is on duty. Here's what's happening in your business today.`
            : loading
              ? 'Waking up the command center…'
              : "We can't reach the backend right now."
        }
        aiOnline={aiOnline}
        aiNumber={summary?.business.aiNumber}
        onListenClick={summary?.recentCalls.length ? listenToRecent : undefined}
      />

      <div className="px-6 md:px-9 pt-8 pb-16 max-w-[1280px]">
        {error && <ApiError message={error} onRetry={load} />}

        {summary && (
          <>
            {/* ─── Today's activity — business-outcome tiles ─────────────────── */}
            <div className="eyebrow text-ink-500 mb-3">Today's activity</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <MetricTile
                eyebrow="Revenue captured"
                value={summary.hero.recoveredRevenue}
                suffix="$"
                outcome={
                  summary.hero.jobsBooked > 0
                    ? `From ${summary.hero.jobsBooked} job${summary.hero.jobsBooked === 1 ? '' : 's'} booked by AI this month.`
                    : 'No jobs booked yet. Forward calls to get started.'
                }
                icon={<Icon.Booking size={16} />}
                tone="ember"
                delta={`Avg. job value $${summary.hero.avgJobValue}`}
              />
              <MetricTile
                eyebrow="Calls handled"
                value={summary.stats.callsAnswered}
                outcome="Calls answered automatically this month — no missed opportunities."
                icon={<Icon.Phone size={16} />}
                tone="info"
                delta={`${summary.stats.callsAnsweredPct}% pickup rate`}
              />
              <MetricTile
                eyebrow="Emergencies routed"
                value={summary.stats.emergenciesRouted}
                outcome={
                  summary.stats.emergenciesRouted > 0
                    ? 'Urgent calls transferred straight to you this month.'
                    : 'No emergencies detected this month.'
                }
                icon={<Icon.Alert size={16} />}
                tone={summary.stats.emergenciesRouted > 0 ? 'danger' : 'neutral'}
                delta={`${summary.hero.afterHoursPct}% after-hours activity`}
              />
            </div>

            {/* ─── Command center: AI Pulse + Live Activity ──────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mb-8">
              <AIPulse
                online={aiOnline}
                aiNumber={summary.business.aiNumber}
                todayCalls={summary.stats.weekCalls}
                todayBookings={summary.stats.jobsBookedDelta}
                todayEmergencies={summary.stats.emergenciesRouted}
                recentCalls={summary.recentCalls}
              />
              <ActivityTimeline
                calls={summary.recentCalls}
                onOpen={setOpenCallId}
                emptyHint="Your AI receptionist is standing by. Live activity will appear here the moment a customer calls."
              />
            </div>

            {/* ─── Recent calls list ─────────────────────────────────────────── */}
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <div className="eyebrow text-ink-500 mb-1">Recent calls</div>
                <h2 className="text-headline text-ink">Every conversation, captured.</h2>
              </div>
              <Link
                href="/calls"
                className="text-ember font-semibold text-sm hover:text-ember-hover flex items-center gap-1"
              >
                View all calls
                <span aria-hidden>→</span>
              </Link>
            </div>

            {summary.recentCalls.length === 0 ? (
              <EmptyCallsCard />
            ) : (
              <div className="flex flex-col gap-2.5">
                {summary.recentCalls.map((c) => (
                  <CallTicket key={c.id} row={c} onOpen={() => setOpenCallId(c.id)} />
                ))}
              </div>
            )}
          </>
        )}

        {!summary && !error && loading && <Skeleton />}
      </div>

      <CallModal callId={openCallId} onClose={() => setOpenCallId(null)} />
    </>
  );
}

function EmptyCallsCard() {
  return (
    <div className="card p-10 text-center">
      <div className="mx-auto w-14 h-14 rounded-full bg-ember-soft grid place-items-center mb-4">
        <Icon.Phone className="text-ember" size={22} />
      </div>
      <h3 className="text-headline text-ink">No calls yet</h3>
      <p className="text-ink-500 text-[13.5px] mt-1 max-w-sm mx-auto">
        Your first customer call will appear here automatically the moment your AI receptionist picks up.
      </p>
    </div>
  );
}
