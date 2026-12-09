'use client';
import { SignOutButton, UserButton, useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Icon } from '@/components/ui/Icon';
import { StatusDot } from '@/components/ui/StatusDot';

// Intelligence indicators shown next to nav items. Fetched from /dashboard/summary
// and refreshed on a slow poll so the sidebar always reflects today's state.
type NavPulse = {
  aiOnline: boolean;
  todayBookings: number;
  todayCalls: number;
  emergencies: number;
};

const PRIMARY_NAV = [
  { key: 'overview', label: 'Overview',     href: '/',         Icon: Icon.Overview },
  { key: 'calls',    label: 'Calls',        href: '/calls',    Icon: Icon.Phone   },
  { key: 'bookings', label: 'Bookings',     href: '/bookings', Icon: Icon.Booking },
  { key: 'agent',    label: 'Your Agent',   href: '/agent',    Icon: Icon.Agent   },
  { key: 'number',   label: 'Phone Number', href: '/number',   Icon: Icon.Hash    },
  { key: 'billing',  label: 'Billing',      href: '/billing',  Icon: Icon.Billing },
] as const;

const SECONDARY_NAV = [
  { key: 'test',     label: 'Test Agent',   href: '/test',     Icon: Icon.Test     },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useUser();
  const [pulse, setPulse] = useState<NavPulse>({
    aiOnline: false,
    todayBookings: 0,
    todayCalls: 0,
    emergencies: 0,
  });

  // Poll the summary every 30s so the sidebar counters stay honest without being chatty.
  useEffect(() => {
    let cancelled = false;
    const load = () =>
      api
        .getSummary()
        .then((s) => {
          if (cancelled) return;
          setPulse({
            aiOnline: !!s.business.aiNumber,
            todayBookings: s.stats.jobsBookedDelta ?? 0,
            todayCalls: s.stats.weekCalls ?? 0,
            emergencies: s.stats.emergenciesRouted ?? 0,
          });
        })
        .catch(() => void 0);
    load();
    const id = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const displayName =
    user?.fullName ??
    user?.primaryEmailAddress?.emailAddress?.split('@')[0] ??
    'Account';

  const indicatorFor = (key: string): number | null => {
    if (key === 'bookings' && pulse.todayBookings > 0) return pulse.todayBookings;
    if (key === 'calls' && pulse.emergencies > 0)      return pulse.emergencies;
    return null;
  };

  return (
    <aside className="bg-ink-950 text-ink-300 flex-col sticky top-0 h-screen w-[248px] hidden md:flex noise">
      {/* Brand */}
      <Link href="/" className="flex items-center gap-2.5 px-5 pt-6 pb-6">
        <div className="w-9 h-9 rounded-[10px] bg-ember grid place-items-center text-white font-black text-lg shadow-[0_2px_8px_rgba(242,107,31,.4)]">
          R
        </div>
        <div className="min-w-0">
          <div className="text-white font-bold text-[17px] tracking-tight leading-none">RingHand</div>
          <div className="text-ink-500 text-[10.5px] uppercase tracking-[.12em] mt-1">Command Center</div>
        </div>
      </Link>

      {/* AI status card — the "living receptionist" indicator */}
      <div className="mx-4 mb-5 rounded-[12px] bg-ink-900/80 border border-ink-800/80 px-3.5 py-3 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />
        <div className="relative flex items-center gap-2.5">
          <StatusDot tone={pulse.aiOnline ? 'live' : 'idle'} pulse={pulse.aiOnline} />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] uppercase tracking-[.14em] text-ink-500 font-semibold">
              AI Receptionist
            </div>
            <div className="text-white text-[13.5px] font-semibold leading-tight mt-0.5">
              {pulse.aiOnline ? 'Answering calls' : 'Not connected'}
            </div>
          </div>
        </div>
      </div>

      {/* Primary nav */}
      <nav className="flex flex-col gap-0.5 px-3">
        {PRIMARY_NAV.map((n) => {
          const on = n.href === '/' ? pathname === '/' : pathname.startsWith(n.href);
          const badge = indicatorFor(n.key);
          const isEmergency = n.key === 'calls' && (pulse.emergencies ?? 0) > 0;
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`group flex items-center gap-3 px-3 py-2.5 rounded-[10px] font-medium text-[14px]
                          transition-colors duration-150 ${
                            on
                              ? 'bg-white/10 text-white'
                              : 'text-ink-300 hover:bg-white/[.04] hover:text-white'
                          }`}
            >
              <n.Icon className={on ? 'text-ember' : 'text-ink-400 group-hover:text-ink-200'} />
              <span className="flex-1">{n.label}</span>
              {badge !== null && (
                <span
                  className={`tabular text-[11px] font-bold px-1.5 min-w-[20px] h-[18px] rounded-md grid place-items-center ${
                    isEmergency
                      ? 'bg-status-danger text-white'
                      : 'bg-ember/20 text-ember'
                  }`}
                >
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Secondary nav */}
      <div className="px-5 mt-6 mb-2 eyebrow text-ink-500">Support</div>
      <nav className="flex flex-col gap-0.5 px-3">
        {SECONDARY_NAV.map((n) => {
          const on = pathname.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`group flex items-center gap-3 px-3 py-2 rounded-[10px] text-[13.5px] transition-colors duration-150 ${
                on ? 'bg-white/10 text-white font-medium' : 'text-ink-400 hover:bg-white/[.04] hover:text-white'
              }`}
            >
              <n.Icon className={on ? 'text-ember' : 'text-ink-500 group-hover:text-ink-300'} />
              {n.label}
            </Link>
          );
        })}
      </nav>

      {/* Account footer */}
      <div className="mt-auto p-3">
        <div className="rounded-[12px] bg-ink-900/80 border border-ink-800/80 px-2.5 py-2.5 flex items-center gap-2.5">
          <UserButton
            appearance={{
              elements: {
                avatarBox: 'w-8 h-8',
              },
            }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-white text-[13px] font-semibold truncate">{displayName}</div>
            <SignOutButton>
              <button className="text-ink-500 text-[10.5px] uppercase tracking-[.09em] hover:text-white transition-colors">
                Sign out
              </button>
            </SignOutButton>
          </div>
        </div>
      </div>
    </aside>
  );
}
