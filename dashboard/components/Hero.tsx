import type { SummaryResponse } from '@/lib/api';

// The signature: "Revenue your agent booked" — money made on calls the contractor
// couldn't pick up. This is the whole pitch and the retention weapon.
export function Hero({ hero }: { hero: SummaryResponse['hero'] }) {
  return (
    <section
      className="relative overflow-hidden rounded-[20px] p-7 text-white"
      style={{ background: 'linear-gradient(150deg, #12161f, #1a2130)' }}
    >
      <div
        aria-hidden
        className="absolute -right-16 -top-16 w-[260px] h-[260px]"
        style={{ background: 'radial-gradient(circle, rgba(255,138,30,.28), transparent 65%)' }}
      />
      <div className="display uppercase tracking-[.1em] text-[12.5px] text-[#ffb877] font-semibold">
        Revenue your agent booked
      </div>
      <div className="display text-[64px] font-extrabold leading-none my-2 tracking-[-.02em]">
        $<span className="text-amber">{hero.recoveredRevenue.toLocaleString()}</span>
      </div>
      <div className="text-[#aeb7c7] text-[15px] max-w-[440px]">
        {hero.jobsBooked > 0
          ? `From ${hero.jobsBooked} job${hero.jobsBooked === 1 ? '' : 's'} booked on calls you couldn't pick up — nights, weekends, and while you were under a sink.`
          : "No jobs booked yet. Forward your line to the AI number to start capturing calls."}
      </div>
      <div className="flex gap-2.5 mt-5 flex-wrap">
        <Chip>
          <b className="text-white">{hero.afterHoursPct}%</b> of these came after hours
        </Chip>
        <Chip>
          <b className="text-white">{hero.missedThisWeek}</b> missed calls this week
        </Chip>
        <Chip>
          Avg. job value <b className="text-white">${hero.avgJobValue}</b>
        </Chip>
      </div>
    </section>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-full px-3.5 py-1.5 text-[13.5px] font-medium text-[#e7ebf2]"
      style={{ background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.1)' }}
    >
      {children}
    </div>
  );
}
