'use client';
import type { CallRow } from '@/lib/api';
import { Icon } from '@/components/ui/Icon';
import { StatusDot } from '@/components/ui/StatusDot';

// AI Pulse — the signature RingHand component. A pulsing "receptionist core" at the
// center, orbited by satellites representing recent AI activity, on a dark grid card.
// Feels alive without being distracting. Renders differently for live vs idle states.

type Satellite = { angle: number; label: string; tone: 'success' | 'danger' | 'info' | 'ember' };

function satellitesFromCalls(calls: CallRow[]): Satellite[] {
  // Take the last few calls and map their outcomes to little orbital markers.
  const take = calls.slice(0, 6);
  return take.map((c, i) => ({
    angle: (360 / Math.max(take.length, 6)) * i - 90,
    label: c.outcome,
    tone:
      c.outcome === 'booked'      ? 'success'
      : c.outcome === 'emergency' ? 'danger'
      : c.outcome === 'transferred' ? 'info'
      : 'ember',
  }));
}

const TONE_COLOR: Record<Satellite['tone'], string> = {
  success: '#0FA968',
  danger:  '#DC3545',
  info:    '#3B6DFF',
  ember:   '#F26B1F',
};

export function AIPulse({
  online,
  aiNumber,
  todayCalls,
  todayBookings,
  todayEmergencies,
  agentName = 'Sarah',
  recentCalls = [],
}: {
  online: boolean;
  aiNumber: string | null | undefined;
  todayCalls: number;
  todayBookings: number;
  todayEmergencies: number;
  agentName?: string;
  recentCalls?: CallRow[];
}) {
  const satellites = satellitesFromCalls(recentCalls);
  const radius = 108; // orbital radius from center

  return (
    <div className="relative overflow-hidden rounded-card card-dark noise">
      <div className="absolute inset-0 bg-grid-dark opacity-30" />
      {/* Radial glow — sits behind the pulse when online */}
      {online && (
        <div
          className="absolute pointer-events-none"
          style={{
            top: '50%',
            left: '50%',
            width: 420,
            height: 420,
            transform: 'translate(-50%, -50%)',
            background: 'radial-gradient(circle, rgba(242,107,31,.35), rgba(242,107,31,0) 55%)',
          }}
        />
      )}

      <div className="relative flex flex-col lg:flex-row gap-6 p-6 lg:p-8">
        {/* Left — the visual core */}
        <div className="relative flex-shrink-0 mx-auto lg:mx-0" style={{ width: 280, height: 280 }}>
          <svg
            viewBox="-140 -140 280 280"
            width={280}
            height={280}
            className="absolute inset-0"
            aria-hidden
          >
            {/* Outer static rings for depth */}
            <circle cx="0" cy="0" r="130" fill="none" stroke="rgba(255,255,255,.06)" strokeWidth="1" />
            <circle cx="0" cy="0" r="105" fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="1" strokeDasharray="2 4" />

            {/* Animated expanding rings — only when online */}
            {online && (
              <>
                <circle cx="0" cy="0" r="40" fill="none" stroke="#F26B1F" strokeWidth="1.5" opacity="0.6">
                  <animate attributeName="r" values="40;110;110" dur="3s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.6;0;0" dur="3s" repeatCount="indefinite" />
                </circle>
                <circle cx="0" cy="0" r="40" fill="none" stroke="#F26B1F" strokeWidth="1.5" opacity="0.4">
                  <animate attributeName="r" values="40;110;110" dur="3s" begin="1s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.4;0;0" dur="3s" begin="1s" repeatCount="indefinite" />
                </circle>
                <circle cx="0" cy="0" r="40" fill="none" stroke="#F26B1F" strokeWidth="1.5" opacity="0.3">
                  <animate attributeName="r" values="40;110;110" dur="3s" begin="2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.3;0;0" dur="3s" begin="2s" repeatCount="indefinite" />
                </circle>
              </>
            )}

            {/* Orbital satellites — one per recent call, color = outcome */}
            {satellites.map((s, i) => {
              const rad = (s.angle * Math.PI) / 180;
              const x = Math.cos(rad) * radius;
              const y = Math.sin(rad) * radius;
              return (
                <g key={i}>
                  <circle cx={x} cy={y} r="4" fill={TONE_COLOR[s.tone]} opacity="0.9" />
                  <circle cx={x} cy={y} r="8" fill={TONE_COLOR[s.tone]} opacity="0.15" />
                </g>
              );
            })}

            {/* Core disc */}
            <circle
              cx="0"
              cy="0"
              r="42"
              fill={online ? 'url(#coreGrad)' : '#252E42'}
              stroke={online ? '#F26B1F' : '#3B4560'}
              strokeWidth="1.5"
            />
            <defs>
              <radialGradient id="coreGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFB47A" />
                <stop offset="60%" stopColor="#F26B1F" />
                <stop offset="100%" stopColor="#B24A11" />
              </radialGradient>
            </defs>

            {/* Center monogram */}
            <text
              x="0"
              y="0"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="26"
              fontWeight="900"
              fill="#fff"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              R
            </text>
          </svg>
        </div>

        {/* Right — the narrative */}
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <div className="flex items-center gap-2.5 mb-3">
            <StatusDot tone={online ? 'live' : 'idle'} pulse={online} />
            <span className="text-[10.5px] font-bold uppercase tracking-[.14em] text-ink-400">
              AI Receptionist
            </span>
          </div>

          <h2 className="text-white text-[26px] font-bold tracking-tight leading-tight">
            {online ? (
              <>
                {agentName} is answering
                <br />
                <span className="text-ember">your calls</span> 24/7.
              </>
            ) : (
              <>Your receptionist is <span className="text-ink-400">offline</span>.</>
            )}
          </h2>

          {online ? (
            <p className="text-ink-300 text-[14.5px] leading-relaxed mt-3 max-w-md">
              {todayCalls > 0 ? (
                <>
                  Today, {agentName} handled{' '}
                  <b className="text-white tabular">{todayCalls}</b>{' '}
                  {todayCalls === 1 ? 'call' : 'calls'}
                  {todayBookings > 0 && (
                    <>
                      {' '}and booked{' '}
                      <b className="text-white tabular">{todayBookings}</b>{' '}
                      {todayBookings === 1 ? 'job' : 'jobs'} automatically
                    </>
                  )}
                  {todayEmergencies > 0 && (
                    <>
                      {' '}·{' '}
                      <b className="text-status-danger tabular">{todayEmergencies}</b>{' '}
                      {todayEmergencies === 1 ? 'emergency' : 'emergencies'} routed to you
                    </>
                  )}
                  .
                </>
              ) : (
                <>Standing by. Your line is live at{' '}
                <span className="tabular text-white">{aiNumber ?? '—'}</span> — the first call
                will appear here in seconds.</>
              )}
            </p>
          ) : (
            <p className="text-ink-400 text-[14.5px] leading-relaxed mt-3 max-w-md">
              No phone number attached. Finish onboarding to buy or attach a number and put your
              AI receptionist to work.
            </p>
          )}

          {/* Live status row */}
          {online && aiNumber && (
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
              <MiniStat icon={<Icon.Phone className="text-ember" />} label="Live number" value={aiNumber} mono />
              <MiniStat
                icon={<span className="text-status-success text-[15px]">●</span>}
                label="Status"
                value="Answering"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  icon,
  label,
  value,
  mono = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 grid place-items-center">
        {icon}
      </div>
      <div>
        <div className="text-[10px] uppercase tracking-[.11em] text-ink-500 font-semibold">
          {label}
        </div>
        <div className={`text-white text-[13.5px] font-semibold ${mono ? 'tabular' : ''}`}>
          {value}
        </div>
      </div>
    </div>
  );
}
