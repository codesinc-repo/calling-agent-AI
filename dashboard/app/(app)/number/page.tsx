'use client';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { ApiError } from '@/components/UiStates';
import { api, type TenantConfig } from '@/lib/api';

export default function NumberPage() {
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    api
      .getTenant()
      .then((r) => setTenant(r.tenant))
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const copy = async (label: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <>
      <PageHeader title="Phone number" subtitle="Your AI number and forwarding instructions." />
      <div className="px-4 md:px-[30px] pt-6 pb-16 max-w-[880px]">
        {error && <ApiError message={error} onRetry={load} />}

        {!tenant && !error && <div className="h-52 bg-slate-100 animate-pulse rounded-card" />}

        {tenant && (
          <div className="space-y-6">
            <section className="bg-slate-900 rounded-[20px] p-7 text-white text-center relative overflow-hidden">
              <div className="display uppercase text-[11px] tracking-[.1em] text-[#ffb877] font-semibold">
                Your AI number
              </div>
              <div className="display text-[52px] font-extrabold my-2">
                {tenant.aiNumber ?? 'not provisioned'}
              </div>
              {tenant.aiNumber && (
                <div className="flex gap-2 justify-center mt-3">
                  <a
                    href={`tel:${tenant.aiNumber.replace(/[^\d+]/g, '')}`}
                    className="bg-amber text-[#3a1c00] font-semibold rounded-lg px-4 py-2 text-sm"
                  >
                    Call to test
                  </a>
                  <button
                    onClick={() => copy('ai', tenant.aiNumber ?? '')}
                    className="bg-white/10 border border-white/15 text-white font-semibold rounded-lg px-4 py-2 text-sm"
                  >
                    {copied === 'ai' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              )}
            </section>

            <section className="bg-white border border-line rounded-card p-6">
              <div className="display text-[18px] font-bold mb-1">Forwarding mode</div>
              <p className="text-muted text-[13.5px] mb-3">
                Currently: <b className="text-ink">{tenant.forwardingMode}</b>.{' '}
                {tenant.forwardingMode === 'overflow'
                  ? 'The AI only picks up when you don\'t — safest to start.'
                  : 'The AI answers every call.'}
              </p>
              <div className="text-muted text-[13.5px]">
                Change this in <a href="/agent" className="text-brand-blue font-semibold">Your agent</a>.
              </div>
            </section>

            <section className="bg-white border border-line rounded-card p-6">
              <div className="display text-[18px] font-bold mb-4">Set up call forwarding on your carrier</div>

              <ForwardBlock
                carrier="AT&T / T-Mobile / most GSM carriers"
                busy={`*67*${digits(tenant.aiNumber)}#`}
                noAnswer={`*61*${digits(tenant.aiNumber)}#`}
                unreachable={`*62*${digits(tenant.aiNumber)}#`}
                copied={copied}
                onCopy={copy}
              />
              <div className="my-4 border-t border-line" />
              <ForwardBlock
                carrier="Verizon"
                busy={`*71 ${digits(tenant.aiNumber)}`}
                noAnswer={`*71 ${digits(tenant.aiNumber)} (after 3 rings)`}
                unreachable={`*72 ${digits(tenant.aiNumber)}`}
                copied={copied}
                onCopy={copy}
              />
              <div className="mt-4 bg-brand-blue-soft border border-brand-blue text-[#2a52c0] rounded-lg px-3 py-2 text-[13px]">
                Not sure which one to use? <b>Start with Busy + No-Answer + Unreachable</b> (that is the
                &quot;overflow&quot; setup). To disable forwarding on any carrier, dial <code>##002#</code>.
              </div>
            </section>

            <section className="bg-white border border-line rounded-card p-6">
              <div className="display text-[18px] font-bold mb-2">Transfer number</div>
              <p className="text-muted text-[13.5px] mb-3">
                Where the agent warm-transfers emergencies.
              </p>
              <div className="flex items-center gap-2">
                <code className="bg-slate-100 rounded-lg px-3 py-2 text-[14.5px] font-mono flex-1">
                  {tenant.transferNumber ?? 'not set'}
                </code>
                {tenant.transferNumber && (
                  <button
                    onClick={() => copy('xfer', tenant.transferNumber ?? '')}
                    className="bg-white border border-line font-semibold rounded-lg px-3 py-2 text-sm"
                  >
                    {copied === 'xfer' ? 'Copied!' : 'Copy'}
                  </button>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </>
  );
}

function digits(n: string | null | undefined) {
  return (n ?? '').replace(/[^\d]/g, '');
}

function ForwardBlock({
  carrier,
  busy,
  noAnswer,
  unreachable,
  copied,
  onCopy,
}: {
  carrier: string;
  busy: string;
  noAnswer: string;
  unreachable: string;
  copied: string | null;
  onCopy: (label: string, val: string) => void;
}) {
  const rows = [
    { key: `${carrier}-busy`, label: 'When line is busy', val: busy },
    { key: `${carrier}-noa`, label: 'When no answer', val: noAnswer },
    { key: `${carrier}-un`, label: 'When phone off / no signal', val: unreachable },
  ];
  return (
    <div>
      <div className="display text-[13px] uppercase tracking-[.07em] text-muted font-semibold mb-2">{carrier}</div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-2">
            <div className="w-[210px] text-muted text-[13px]">{r.label}</div>
            <code className="bg-slate-100 rounded-lg px-3 py-1.5 text-[13.5px] font-mono flex-1">{r.val}</code>
            <button
              onClick={() => onCopy(r.key, r.val)}
              className="bg-white border border-line font-semibold rounded-lg px-3 py-1.5 text-[13px]"
            >
              {copied === r.key ? 'Copied!' : 'Copy'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
