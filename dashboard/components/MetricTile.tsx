import type { ReactNode } from 'react';

// MetricTile — always frames the number as a business outcome, per the spec's
// UX principle: "27 calls handled automatically" beats "27 calls".

type Tone = 'ember' | 'success' | 'danger' | 'info' | 'neutral';

const TONE_ACCENT: Record<Tone, string> = {
  ember:   'text-ember',
  success: 'text-status-success',
  danger:  'text-status-danger',
  info:    'text-status-info',
  neutral: 'text-ink',
};
const TONE_BADGE_BG: Record<Tone, string> = {
  ember:   'bg-ember-soft text-ember',
  success: 'bg-status-successSoft text-status-successInk',
  danger:  'bg-status-dangerSoft text-status-dangerInk',
  info:    'bg-status-infoSoft text-status-infoInk',
  neutral: 'bg-ink-100 text-ink-600',
};

export function MetricTile({
  eyebrow,
  value,
  outcome,
  icon,
  tone = 'ember',
  delta,
  suffix,
}: {
  eyebrow: string;
  value: number | string;
  outcome: string;   // "handled automatically", "booked by AI", "routed to you"
  icon?: ReactNode;
  tone?: Tone;
  delta?: string;    // small caption underneath
  suffix?: string;   // e.g. "$" or "min"
}) {
  return (
    <div className="card p-5 relative overflow-hidden">
      {/* Tone accent rail on the left */}
      <span
        aria-hidden
        className={`absolute left-0 top-5 bottom-5 w-[3px] rounded-r-full ${TONE_ACCENT[tone].replace('text-', 'bg-')}`}
      />

      <div className="flex items-start justify-between">
        <div className="eyebrow text-ink-500">{eyebrow}</div>
        {icon && (
          <div className={`w-8 h-8 rounded-[10px] grid place-items-center ${TONE_BADGE_BG[tone]}`}>
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-baseline gap-1 mt-2.5">
        {suffix === '$' && <span className={`text-[22px] font-bold ${TONE_ACCENT[tone]}`}>$</span>}
        <span className={`tabular text-[38px] font-bold leading-none ${TONE_ACCENT[tone]}`}>
          {typeof value === 'number' ? value.toLocaleString() : value}
        </span>
        {suffix && suffix !== '$' && (
          <span className="text-ink-500 text-[13px] font-semibold ml-1">{suffix}</span>
        )}
      </div>

      <div className="mt-2 text-[13.5px] text-ink-600 leading-snug">{outcome}</div>

      {delta && (
        <div className="mt-3 pt-3 border-t border-line/70 text-[12px] text-ink-500 tabular">
          {delta}
        </div>
      )}
    </div>
  );
}
