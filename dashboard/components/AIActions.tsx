import type { CallDetail } from '@/lib/api';

// AI Actions — signature component. Shows the checklist of things the AI actually did
// during a call, inferred from the call's outcome + booking presence + transcript hints.
// Reinforces the product's core claim: "the AI works for you."

type ActionItem = { label: string; done: boolean; danger?: boolean };

function inferActions(call: CallDetail): ActionItem[] {
  const answered = true; // if the call exists at all, the AI answered it
  const transcript = call.transcript ?? [];
  const askedForDetails = transcript.some((l) =>
    /name|number|address|phone|service|when/i.test(l.text)
  );
  const checkedAvailability =
    call.hasBooking ||
    transcript.some((l) => /availab|schedule|slot|time|tomorrow|today|monday|tuesday|wednesday|thursday|friday/i.test(l.text));
  const identifiedService =
    !!call.booking?.service ||
    transcript.some((l) => /repair|install|clean|leak|drain|water|heater|hvac|plumbing|electric/i.test(l.text));
  const emergencyClassified = call.outcome === 'emergency' || !!call.booking?.isEmergency;
  const booked = !!call.booking;
  const transferred = call.outcome === 'transferred';
  const message = call.outcome === 'message';

  return [
    { label: 'Answered the call', done: answered },
    { label: 'Identified the customer', done: askedForDetails },
    { label: 'Identified the service needed', done: identifiedService },
    ...(emergencyClassified ? [{ label: 'Classified as emergency', done: true, danger: true }] : []),
    ...(checkedAvailability ? [{ label: 'Checked availability', done: true }] : []),
    ...(booked ? [{ label: 'Booked the appointment', done: true }] : []),
    ...(transferred ? [{ label: 'Transferred to you', done: true }] : []),
    ...(message ? [{ label: 'Took a callback message', done: true }] : []),
  ];
}

export function AIActions({ call }: { call: CallDetail }) {
  const items = inferActions(call);
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="eyebrow text-ink-500">AI actions</div>
        <span className="tabular text-[11px] text-ink-400">
          {items.filter((i) => i.done).length}/{items.length}
        </span>
      </div>
      <ul className="space-y-2.5">
        {items.map((item, i) => (
          <li
            key={i}
            className="flex items-center gap-3 animate-fade-in-up"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <span
              className={`w-5 h-5 rounded-full grid place-items-center flex-shrink-0 ${
                item.danger
                  ? 'bg-status-dangerSoft text-status-dangerInk'
                  : item.done
                    ? 'bg-status-successSoft text-status-successInk'
                    : 'bg-ink-100 text-ink-400'
              }`}
            >
              {item.done ? (
                <svg width={11} height={11} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 6.5 5 9l4.5-5.5" />
                </svg>
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-ink-300" />
              )}
            </span>
            <span
              className={`text-[13.5px] ${item.done ? 'text-ink font-medium' : 'text-ink-400'}`}
            >
              {item.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
