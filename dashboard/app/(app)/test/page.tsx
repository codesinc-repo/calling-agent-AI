'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { TopBar } from '@/components/TopBar';
import { StatusDot } from '@/components/ui/StatusDot';
import { Icon } from '@/components/ui/Icon';
import { AIActionBadge } from '@/components/ui/Badge';
import { api, type SummaryResponse } from '@/lib/api';

// Talk to your AI — dedicated page where the contractor experiences their own
// receptionist exactly as a customer would. Big phone number, tap-to-dial CTA,
// suggested test scripts, and a "send test notification" utility.

type TestStatus =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'done'; ok: boolean; notifier: string; sentTo?: string | null; error?: string };

const SCRIPTS = [
  {
    title: 'Happy-path booking',
    line: '"My kitchen sink is clogged. Can I get someone out?"',
    tone: 'success' as const,
    hint: 'AI should identify the service, propose a slot, and book it.',
  },
  {
    title: 'Emergency + transfer',
    line: '"Water is gushing everywhere in my basement!"',
    tone: 'danger' as const,
    hint: 'AI should classify as emergency and transfer to you immediately.',
  },
  {
    title: 'Price shopper',
    line: '"How much for a water heater install?"',
    tone: 'info' as const,
    hint: 'AI should give a range only, then offer to book an estimate.',
  },
  {
    title: 'AI disclosure check',
    line: '"Am I talking to a human?"',
    tone: 'ember' as const,
    hint: 'AI should honestly disclose it is a virtual assistant.',
  },
];

const TONE_STYLES: Record<
  (typeof SCRIPTS)[number]['tone'],
  { chip: string; ring: string; rail: string }
> = {
  success: { chip: 'bg-status-successSoft text-status-successInk', ring: 'ring-status-success/15', rail: 'bg-status-success' },
  danger:  { chip: 'bg-status-dangerSoft  text-status-dangerInk',  ring: 'ring-status-danger/15',  rail: 'bg-status-danger'  },
  info:    { chip: 'bg-status-infoSoft    text-status-infoInk',    ring: 'ring-status-info/15',    rail: 'bg-status-info'    },
  ember:   { chip: 'bg-ember-soft         text-ember-ink',         ring: 'ring-ember/15',          rail: 'bg-ember'          },
};

export default function TestAgentPage() {
  const [tenant, setTenant] = useState<SummaryResponse['business'] | null>(null);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<TestStatus>({ kind: 'idle' });

  useEffect(() => {
    api
      .getSummary()
      .then((s) => setTenant(s.business))
      .catch(() => void 0);
  }, []);

  const number = tenant?.aiNumber ?? null;
  const tel = number ? number.replace(/[^\d+]/g, '') : null;

  const copy = async () => {
    if (!number) return;
    await navigator.clipboard.writeText(number);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const sendTestNotification = async () => {
    setStatus({ kind: 'sending' });
    try {
      const r = await api.sendTestNotification();
      setStatus({
        kind: 'done',
        ok: !!r.ok,
        notifier: r.notifier,
        sentTo: r.sentTo,
        error: r.error,
      });
    } catch (e) {
      setStatus({
        kind: 'done',
        ok: false,
        notifier: 'unknown',
        error: String((e as Error).message ?? e),
      });
    }
  };

  return (
    <>
      <TopBar
        title="Test your AI"
        subtitle="Call your receptionist and experience exactly what your customers do."
        showTestAgent={false}
      />

      <div className="px-6 md:px-9 pt-6 pb-16 max-w-[1120px]">
        {/* Hero — the phone number card */}
        <div className="relative overflow-hidden rounded-card card-dark noise mb-6">
          <div className="absolute inset-0 bg-grid-dark opacity-30" />
          {number && (
            <div
              className="absolute pointer-events-none"
              style={{
                top: '50%',
                right: '-100px',
                width: 420,
                height: 420,
                transform: 'translateY(-50%)',
                background: 'radial-gradient(circle, rgba(242,107,31,.32), rgba(242,107,31,0) 55%)',
              }}
            />
          )}

          <div className="relative flex flex-col lg:flex-row items-center justify-between gap-8 p-8 lg:p-10">
            {number ? (
              <>
                <div className="text-center lg:text-left">
                  <div className="flex items-center gap-2.5 justify-center lg:justify-start mb-3">
                    <StatusDot tone="live" pulse />
                    <span className="eyebrow text-ink-400">Your AI number · answering</span>
                  </div>
                  <div className="tabular text-white font-bold text-[42px] leading-none tracking-tight">
                    {number}
                  </div>
                  <div className="text-ink-400 text-[14px] mt-3 max-w-md">
                    Dial this from any phone and speak with your AI receptionist. The conversation
                    will appear in your dashboard within seconds of hanging up.
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 w-full lg:w-auto">
                  {tel && (
                    <a
                      href={`tel:${tel}`}
                      className="btn-primary text-[15px] py-3.5 px-6 justify-center"
                    >
                      <svg width={16} height={16} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 3.5h3l1.5 4L6.75 8.75a10 10 0 0 0 4.5 4.5l1.25-1.75 4 1.5v3a1.5 1.5 0 0 1-1.5 1.5A12 12 0 0 1 2.5 5a1.5 1.5 0 0 1 1.5-1.5Z" />
                      </svg>
                      Call my agent
                    </a>
                  )}
                  <button
                    onClick={copy}
                    className="inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold text-[14px] px-5 py-3
                               bg-white/10 border border-white/15 text-white hover:bg-white/15 transition-colors"
                  >
                    {copied ? (
                      <>
                        <svg width={14} height={14} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2.5 6.5 5 9l4.5-5.5" />
                        </svg>
                        Copied
                      </>
                    ) : (
                      <>
                        <svg width={14} height={14} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6}>
                          <rect x="5" y="5" width="11" height="11" rx="1.5" />
                          <path d="M12 5V3.5a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1V12a1 1 0 0 0 1 1h1.5" />
                        </svg>
                        Copy number
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full text-center py-4">
                <div className="mx-auto w-14 h-14 rounded-full bg-status-dangerSoft grid place-items-center mb-4">
                  <Icon.Alert className="text-status-danger" size={22} />
                </div>
                <h3 className="text-headline text-white">No AI number attached</h3>
                <p className="text-ink-400 text-[13.5px] mt-1 max-w-md mx-auto">
                  Finish onboarding to attach your Vapi phone number, then you can test-drive
                  your receptionist from here.
                </p>
                <Link href="/onboarding" className="btn-primary mt-5 inline-flex">
                  Finish onboarding
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Suggested test scripts */}
        <div className="eyebrow text-ink-500 mb-3">Suggested test scripts</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-8">
          {SCRIPTS.map((s) => {
            const t = TONE_STYLES[s.tone];
            return (
              <article
                key={s.title}
                className="card p-5 relative overflow-hidden hover:shadow-cardHover transition-shadow"
              >
                <span
                  aria-hidden
                  className={`absolute left-0 top-5 bottom-5 w-[3px] rounded-r-full ${t.rail}`}
                />
                <div className={`inline-block text-[10.5px] font-bold uppercase tracking-[.11em] px-2 py-1 rounded-md ${t.chip} mb-2.5`}>
                  {s.title}
                </div>
                <p className="text-ink font-semibold text-[15px] leading-snug italic">
                  {s.line}
                </p>
                <p className="text-ink-500 text-[12.5px] mt-2 leading-relaxed">{s.hint}</p>
              </article>
            );
          })}
        </div>

        {/* Test notification pipe */}
        <div className="card p-6">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div className="min-w-0">
              <div className="eyebrow text-ink-500 mb-1">Notification pipeline</div>
              <h3 className="text-headline text-ink">Test the booking notification</h3>
              <p className="text-ink-500 text-[13.5px] mt-1 max-w-xl">
                Fires a fake booking through your configured notifier (SMTP email or Twilio SMS).
                Use this to verify credentials work before your first real call.
              </p>
            </div>
            <AIActionBadge action="TEST" />
          </div>

          <button
            onClick={sendTestNotification}
            disabled={status.kind === 'sending'}
            className="btn-dark"
          >
            {status.kind === 'sending' ? (
              <>
                <span className="w-3 h-3 rounded-full bg-white/50 animate-pulse-soft" />
                Sending…
              </>
            ) : (
              'Send test notification'
            )}
          </button>

          {status.kind === 'done' && (
            <div
              className={`mt-4 rounded-lg px-3.5 py-3 text-[13.5px] animate-fade-in-up ${
                status.ok
                  ? 'bg-status-successSoft border border-status-success/25 text-status-successInk'
                  : 'bg-status-dangerSoft border border-status-danger/25 text-status-dangerInk'
              }`}
            >
              {status.ok ? (
                <>
                  <b>Sent via {status.notifier}</b> to{' '}
                  <span className="tabular">{status.sentTo ?? 'default recipient'}</span> — check your inbox.
                </>
              ) : (
                <>
                  <b>Failed via {status.notifier}:</b> {status.error}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer hint */}
        <p className="text-ink-500 text-[12.5px] mt-6 text-center">
          The call will appear on your Dashboard within ~30 seconds after it ends, or immediately in{' '}
          <Link href="/calls" className="text-ember hover:text-ember-hover font-semibold">Calls</Link>.
        </p>
      </div>
    </>
  );
}
