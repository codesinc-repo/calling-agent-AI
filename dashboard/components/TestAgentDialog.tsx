'use client';
import { useState } from 'react';
import { api } from '@/lib/api';

export function TestAgentDialog({
  open,
  onClose,
  aiNumber,
}: {
  open: boolean;
  onClose: () => void;
  aiNumber: string | null | undefined;
}) {
  const [copied, setCopied] = useState(false);
  const [testStatus, setTestStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'sending' }
    | { kind: 'done'; notifier: string; ok: boolean; error?: string; sentTo?: string | null }
  >({ kind: 'idle' });
  if (!open) return null;

  const number = aiNumber ?? null;
  const tel = number ? number.replace(/[^\d+]/g, '') : null;

  const copy = async () => {
    if (!number) return;
    await navigator.clipboard.writeText(number);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const sendTestEmail = async () => {
    setTestStatus({ kind: 'sending' });
    try {
      const r = await api.sendTestNotification();
      setTestStatus({
        kind: 'done',
        notifier: r.notifier,
        ok: !!r.ok,
        error: r.error,
        sentTo: r.sentTo,
      });
    } catch (e) {
      setTestStatus({ kind: 'done', notifier: 'unknown', ok: false, error: String((e as Error).message ?? e) });
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-5"
      style={{ background: 'rgba(18,22,31,.5)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-[18px] w-[520px] max-w-full shadow-2xl">
        <div className="px-6 py-5 border-b border-line flex justify-between items-start">
          <div>
            <h3 className="display text-xl font-bold">Test your agent</h3>
            <p className="text-muted text-[13.5px] mt-0.5">Call the AI number and pretend to be a customer.</p>
          </div>
          <button
            onClick={onClose}
            className="bg-slate-100 w-8 h-8 rounded-lg text-muted text-base cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-5">
          {number ? (
            <div className="bg-slate-900 rounded-xl px-5 py-4 text-white text-center">
              <div className="display uppercase text-[11px] tracking-[.1em] text-[#ffb877] font-semibold mb-2">
                Your AI number
              </div>
              <div className="display text-[34px] font-extrabold">{number}</div>
              <div className="flex gap-2 justify-center mt-4">
                {tel && (
                  <a
                    href={`tel:${tel}`}
                    className="bg-amber text-[#3a1c00] font-semibold rounded-lg px-4 py-2 text-sm"
                  >
                    Call now
                  </a>
                )}
                <button
                  onClick={copy}
                  className="bg-white/10 border border-white/15 text-white font-semibold rounded-lg px-4 py-2 text-sm"
                >
                  {copied ? 'Copied!' : 'Copy number'}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-brand-red-soft border border-brand-red text-[#c02a2f] rounded-xl px-4 py-3 text-sm">
              No AI number is set on this tenant yet. Buy a Twilio number, attach it to your Retell agent, then
              paste it into <b>Your agent</b> → <b>Phone number</b>.
            </div>
          )}

          <div>
            <div className="display uppercase text-[11px] tracking-[.09em] text-muted font-semibold mb-2">
              Suggested test scripts
            </div>
            <ol className="text-[14px] leading-relaxed list-decimal ml-5 space-y-1">
              <li>&quot;My kitchen sink is clogged. Can I get someone out?&quot; — happy-path booking.</li>
              <li>&quot;Water is gushing everywhere in my basement!&quot; — emergency + transfer.</li>
              <li>&quot;How much for a water heater install?&quot; — price shopper.</li>
              <li>&quot;Am I talking to a human?&quot; — AI disclosure check.</li>
            </ol>
          </div>

          <div className="text-[13px] text-muted">
            The call will appear on the Dashboard within ~30 seconds after it ends (auto-refresh) or immediately in <b>Calls</b>.
          </div>

          <div className="border-t border-line pt-4">
            <div className="display uppercase text-[11px] tracking-[.09em] text-muted font-semibold mb-2">
              Test the notification pipe
            </div>
            <p className="text-[13px] text-muted mb-2">
              Fires a fake booking through the configured notifier (SMTP email or Twilio SMS). Use this to check your credentials work.
            </p>
            <button
              onClick={sendTestEmail}
              disabled={testStatus.kind === 'sending'}
              className="bg-slate-900 text-white font-semibold rounded-lg px-4 py-2 text-sm disabled:opacity-50"
            >
              {testStatus.kind === 'sending' ? 'Sending…' : 'Send test notification'}
            </button>
            {testStatus.kind === 'done' && (
              <div
                className={`mt-3 text-[13px] p-2.5 rounded-lg ${
                  testStatus.ok
                    ? 'bg-brand-green-soft text-[#0c7a3c]'
                    : 'bg-brand-red-soft text-[#c02a2f]'
                }`}
              >
                {testStatus.ok
                  ? `Sent via ${testStatus.notifier} to ${testStatus.sentTo ?? 'default recipient'} — check your inbox.`
                  : `Failed via ${testStatus.notifier}: ${testStatus.error}`}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
