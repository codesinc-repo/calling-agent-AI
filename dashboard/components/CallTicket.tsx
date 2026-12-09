import type { CallRow, Outcome } from '@/lib/api';
import { AIActionBadge } from '@/components/ui/Badge';

// Rich call row — a scannable summary card for lists.
// Left rail color = outcome, right column = duration + relative time, top-right = AI action.

const OUTCOME: Record<
  Outcome,
  { rail: string; label: string; chipBg: string; chipText: string; aiVerb?: string }
> = {
  booked:      { rail: 'bg-status-success', label: 'Booked',      chipBg: 'bg-status-successSoft', chipText: 'text-status-successInk', aiVerb: 'BOOKED' },
  emergency:   { rail: 'bg-status-danger',  label: 'Emergency',   chipBg: 'bg-status-dangerSoft',  chipText: 'text-status-dangerInk',  aiVerb: 'CLASSIFIED' },
  transferred: { rail: 'bg-status-info',    label: 'Transferred', chipBg: 'bg-status-infoSoft',    chipText: 'text-status-infoInk',    aiVerb: 'TRANSFERRED' },
  message:     { rail: 'bg-ember',          label: 'Message',     chipBg: 'bg-ember-soft',         chipText: 'text-ember-ink',         aiVerb: 'CAPTURED' },
  abandoned:   { rail: 'bg-ink-300',        label: 'Abandoned',   chipBg: 'bg-ink-100',            chipText: 'text-ink-500' },
};

export function CallTicket({ row, onOpen }: { row: CallRow; onOpen: () => void }) {
  const s = OUTCOME[row.outcome] ?? OUTCOME.abandoned;
  return (
    <article
      onClick={onOpen}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen()}
      tabIndex={0}
      className="group relative bg-surface border border-line/70 rounded-card px-5 py-4
                 hover:shadow-cardHover hover:border-line cursor-pointer transition-all
                 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas
                 grid grid-cols-[auto_1fr_auto] gap-4 items-center"
    >
      {/* Left color rail */}
      <span
        aria-hidden
        className={`absolute left-0 top-4 bottom-4 w-[3px] rounded-r-full ${s.rail}`}
      />

      {/* Outcome chip */}
      <div className="flex flex-col items-start gap-1.5 pl-1.5">
        <span className={`text-[10.5px] font-bold uppercase tracking-[.11em] px-2 py-1 rounded-md ${s.chipBg} ${s.chipText}`}>
          {s.label}
        </span>
        {s.aiVerb && <AIActionBadge action={s.aiVerb} />}
      </div>

      {/* Content */}
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <h4 className="text-[15px] font-semibold text-ink truncate group-hover:text-ember transition-colors">
            {row.who}
          </h4>
          <span className="tabular text-[12.5px] text-ink-500">{row.phone}</span>
        </div>
        <p className="text-ink-500 text-[13px] mt-0.5 truncate">{row.snippet}</p>
      </div>

      {/* Right meta */}
      <div className="text-right flex-shrink-0">
        <div className="tabular text-[15px] font-bold text-ink leading-tight">{row.duration}</div>
        <div className="text-[11.5px] text-ink-500 mt-0.5">{row.ago}</div>
      </div>
    </article>
  );
}
