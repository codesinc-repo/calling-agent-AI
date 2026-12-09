import type { CallDetail } from '@/lib/api';
import { Icon } from '@/components/ui/Icon';
import { Badge, AIActionBadge } from '@/components/ui/Badge';

// Structured metadata about the call: customer, service, location, outcome, value.
// This is what a contractor scans in 5 seconds to know what happened.

export function CallIntelligence({ call }: { call: CallDetail }) {
  const est = estimatedValue(call);
  return (
    <div className="card p-5">
      <div className="eyebrow text-ink-500 mb-3">Call intelligence</div>
      <dl className="space-y-3.5">
        <IntelRow label="Customer" value={call.who} icon={<Icon.Customers size={14} />} />
        <IntelRow
          label="Phone"
          value={<span className="tabular">{call.phone}</span>}
          icon={<Icon.Phone size={14} />}
        />
        {call.booking?.address && (
          <IntelRow
            label="Location"
            value={call.booking.address}
            icon={<Icon.Hash size={14} />}
          />
        )}
        {call.booking?.service && (
          <IntelRow
            label="Service"
            value={call.booking.service}
            icon={<Icon.Booking size={14} />}
          />
        )}
        <IntelRow
          label="Duration"
          value={<span className="tabular">{call.duration}</span>}
          icon={<Icon.Test size={14} />}
        />
        <IntelRow
          label="Outcome"
          value={<OutcomeBadge outcome={call.outcome} isEmergency={call.booking?.isEmergency} />}
          icon={<Icon.Overview size={14} />}
        />
        {est !== null && (
          <IntelRow
            label="Est. value"
            value={<span className="tabular text-ember font-bold">${est.toLocaleString()}</span>}
            icon={<Icon.Billing size={14} />}
          />
        )}
      </dl>
    </div>
  );
}

function OutcomeBadge({
  outcome,
  isEmergency,
}: {
  outcome: CallDetail['outcome'];
  isEmergency?: boolean;
}) {
  if (isEmergency) return <Badge tone="danger">Emergency</Badge>;
  switch (outcome) {
    case 'booked':      return <Badge tone="success">Booked</Badge>;
    case 'emergency':   return <Badge tone="danger">Emergency</Badge>;
    case 'transferred': return <Badge tone="info">Transferred</Badge>;
    case 'message':     return <Badge tone="alert">Message</Badge>;
    default:            return <Badge tone="neutral">{outcome}</Badge>;
  }
}

function IntelRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-6 h-6 rounded-md bg-ink-50 text-ink-500 grid place-items-center flex-shrink-0 mt-0.5">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <dt className="text-[10.5px] uppercase tracking-[.09em] text-ink-400 font-semibold">{label}</dt>
        <dd className="text-[13.5px] text-ink font-medium mt-0.5">{value}</dd>
      </div>
    </div>
  );
}

// Rough revenue estimate: uses booking presence + tenant's average job value.
// Displayed as "Estimated" so the contractor knows it's not a firm quote.
function estimatedValue(call: CallDetail): number | null {
  if (call.hasBooking) return 449; // matches backend avg — will be replaced by tenant pricing later
  return null;
}

// ─── Booking summary card ────────────────────────────────────────────────
export function BookingCard({ call }: { call: CallDetail }) {
  if (!call.booking) return null;
  const b = call.booking;
  const when = new Date(b.scheduledFor).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    <div className="card p-5 border-status-success/30 bg-status-successSoft/40">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="eyebrow text-status-successInk mb-1 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
            Job booked
          </div>
          <div className="text-[15px] font-bold text-ink">
            {b.service}
          </div>
        </div>
        <AIActionBadge action="BOOKED" />
      </div>
      <dl className="space-y-2 text-[13.5px]">
        <BookingRow label="When" value={when} />
        <BookingRow label="Address" value={b.address} />
        {b.confirmationId && (
          <BookingRow
            label="Confirmation"
            value={<span className="tabular">#{b.confirmationId}</span>}
          />
        )}
      </dl>
    </div>
  );
}

function BookingRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-500 text-[12px]">{label}</dt>
      <dd className="text-ink font-semibold text-right">{value}</dd>
    </div>
  );
}
