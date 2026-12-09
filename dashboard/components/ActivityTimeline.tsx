'use client';
import type { CallRow } from '@/lib/api';
import { Icon } from '@/components/ui/Icon';

// ActivityTimeline turns the recent-calls list into a narrative feed:
// "10:42 · AI answered · James Anderson · Booked $180" — feels alive, not tabular.

type Entry = {
  id: string;
  time: string;
  actor: 'ai' | 'system' | 'caller';
  headline: string;
  detail?: string;
  tone: 'success' | 'danger' | 'info' | 'alert' | 'neutral';
  icon: React.ReactNode;
};

const TONE_STYLES: Record<Entry['tone'], { rail: string; iconBg: string; iconRing: string }> = {
  success: { rail: 'bg-status-success', iconBg: 'bg-status-successSoft', iconRing: 'ring-status-success/20' },
  danger:  { rail: 'bg-status-danger',  iconBg: 'bg-status-dangerSoft',  iconRing: 'ring-status-danger/20' },
  info:    { rail: 'bg-status-info',    iconBg: 'bg-status-infoSoft',    iconRing: 'ring-status-info/20' },
  alert:   { rail: 'bg-ember',          iconBg: 'bg-ember-soft',         iconRing: 'ring-ember/20' },
  neutral: { rail: 'bg-ink-300',        iconBg: 'bg-ink-100',            iconRing: 'ring-ink-200' },
};

function entryFromCall(c: CallRow): Entry {
  const timeStr = new Date(c.startedAt).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  switch (c.outcome) {
    case 'booked':
      return {
        id: c.id,
        time: timeStr,
        actor: 'ai',
        headline: `AI booked a job for ${c.who}`,
        detail: c.snippet,
        tone: 'success',
        icon: <Icon.Booking size={16} />,
      };
    case 'emergency':
      return {
        id: c.id,
        time: timeStr,
        actor: 'ai',
        headline: `Emergency detected from ${c.who}`,
        detail: c.snippet,
        tone: 'danger',
        icon: <Icon.Alert size={16} />,
      };
    case 'transferred':
      return {
        id: c.id,
        time: timeStr,
        actor: 'ai',
        headline: `Transferred ${c.who} to you`,
        detail: c.snippet,
        tone: 'info',
        icon: <Icon.Phone size={16} />,
      };
    case 'message':
      return {
        id: c.id,
        time: timeStr,
        actor: 'ai',
        headline: `Message from ${c.who}`,
        detail: c.snippet,
        tone: 'alert',
        icon: <Icon.Phone size={16} />,
      };
    default:
      return {
        id: c.id,
        time: timeStr,
        actor: 'system',
        headline: `${c.who} called`,
        detail: c.snippet,
        tone: 'neutral',
        icon: <Icon.Phone size={16} />,
      };
  }
}

export function ActivityTimeline({
  calls,
  onOpen,
  emptyHint = 'Your AI receptionist is standing by. Activity from live calls will stream in here.',
}: {
  calls: CallRow[];
  onOpen: (id: string) => void;
  emptyHint?: string;
}) {
  if (calls.length === 0) {
    return (
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-1">
          <span className="dot bg-ink-300" />
          <span className="eyebrow">Live activity</span>
        </div>
        <p className="text-ink-500 text-[13.5px] leading-relaxed mt-3">{emptyHint}</p>
      </div>
    );
  }

  const entries = calls.map(entryFromCall);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <span className="dot-live" />
          <span className="eyebrow">Live activity</span>
        </div>
        <span className="tabular text-[11px] text-ink-400">
          {new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </span>
      </div>
      <ol className="relative px-5 pb-5">
        {/* Continuous rail behind icons */}
        <span
          aria-hidden
          className="absolute left-[27px] top-2 bottom-6 w-px bg-line"
        />
        {entries.map((e, i) => {
          const s = TONE_STYLES[e.tone];
          return (
            <li
              key={e.id}
              onClick={() => onOpen(e.id)}
              className="group relative flex gap-3.5 pl-0 py-2.5 rounded-lg -mx-1.5 px-1.5 cursor-pointer hover:bg-ink-50/70 transition-colors animate-fade-in-up"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              {/* Icon */}
              <div className="relative z-10 flex-shrink-0">
                <div
                  className={`w-6 h-6 rounded-full ${s.iconBg} grid place-items-center ring-4 ring-surface`}
                >
                  <span className="text-ink">{e.icon}</span>
                </div>
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="tabular text-[11.5px] text-ink-400 font-semibold">{e.time}</span>
                  <span className={`w-1 h-1 rounded-full ${s.rail}`} />
                  <span className="text-[10.5px] uppercase tracking-[.09em] font-bold text-ink-500">
                    {e.actor === 'ai' ? 'AI Receptionist' : 'Caller'}
                  </span>
                </div>
                <div className="text-[13.5px] text-ink font-semibold mt-0.5 leading-snug group-hover:text-ember transition-colors">
                  {e.headline}
                </div>
                {e.detail && (
                  <div className="text-[12.5px] text-ink-500 mt-0.5 line-clamp-1">{e.detail}</div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
