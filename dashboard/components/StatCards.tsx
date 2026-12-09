import type { SummaryResponse } from '@/lib/api';

export function StatCards({ stats }: { stats: SummaryResponse['stats'] }) {
  const cards = [
    {
      label: 'Jobs booked',
      value: stats.jobsBooked,
      delta: stats.jobsBookedDelta > 0 ? `+${stats.jobsBookedDelta} this week` : 'no new bookings this week',
      deltaMuted: stats.jobsBookedDelta === 0,
      badge: '✓',
      badgeBg: 'bg-brand-green-soft',
    },
    {
      label: 'Calls answered',
      value: stats.callsAnswered,
      delta: `${stats.callsAnsweredPct}% answered`,
      deltaMuted: stats.callsAnswered === 0,
      badge: '☎',
      badgeBg: 'bg-brand-blue-soft',
    },
    {
      label: 'Emergencies routed',
      value: stats.emergenciesRouted,
      delta: stats.emergenciesRouted > 0 ? 'all reached you' : 'none this month',
      deltaMuted: true,
      badge: '!',
      badgeBg: 'bg-brand-red-soft',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
      {cards.map((s) => (
        <div key={s.label} className="bg-white border border-line rounded-card p-5 shadow-card">
          <div className="flex items-center gap-2 text-muted text-[13.5px] font-semibold">
            <span className={`w-[26px] h-[26px] rounded-[7px] grid place-items-center text-sm ${s.badgeBg}`}>
              {s.badge}
            </span>
            {s.label}
          </div>
          <div className="display text-[34px] font-bold mt-1.5 leading-none">{s.value}</div>
          <div className={`text-[13px] mt-1 font-semibold ${s.deltaMuted ? 'text-muted' : 'text-brand-green'}`}>
            {s.delta}
          </div>
        </div>
      ))}
    </div>
  );
}
