'use client';
import { useAuth } from '@clerk/nextjs';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api, setAuthTokenGetter, type TenantConfig, type VapiNumber } from '@/lib/api';

type Step = 0 | 1 | 2 | 3 | 4 | 5;
const STEPS: { key: Step; title: string; sub: string }[] = [
  { key: 0, title: 'Business',   sub: 'Who you are and what you do.' },
  { key: 1, title: 'Services',   sub: 'What you offer and rough prices.' },
  { key: 2, title: 'Agent',      sub: 'Emergencies + transfer number.' },
  { key: 3, title: 'Calendar',   sub: 'Connect Google Calendar for bookings.' },
  { key: 4, title: 'Phone',      sub: 'Provision your AI receptionist number.' },
  { key: 5, title: 'Done',       sub: 'Test it and go live.' },
];

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAuthTokenGetter(() => getToken());
  }, [getToken]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const me = await api.me();
      setTenant(me.tenant);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.replace('/sign-in');
      return;
    }
    load();
  }, [isLoaded, isSignedIn, router, load]);

  const step = (tenant?.onboardingStep ?? 0) as Step;

  const patch = async (data: Partial<TenantConfig> & { step?: number; completed?: boolean }) => {
    setSaving(true);
    setError(null);
    try {
      const { tenant: updated } = await api.patchOnboarding(data);
      setTenant(updated);
      if (data.completed) router.replace('/');
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setSaving(false);
    }
  };

  if (!tenant) {
    return (
      <div className="min-h-screen grid place-items-center bg-paper">
        <div className="text-muted text-sm">{error ?? 'Loading…'}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <div className="max-w-[1000px] mx-auto px-4 md:px-6 py-8">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <div className="display text-3xl font-extrabold">Get RingHand ready</div>
            <div className="text-muted text-sm mt-1">A few minutes and your AI receptionist is live.</div>
          </div>
        </header>

        <div className="grid md:grid-cols-[220px_1fr] gap-6">
          <Stepper current={step} />
          <div className="min-w-0">
            {error && <ErrorBanner message={error} />}
            {step === 0 && <BusinessStep tenant={tenant} saving={saving} onNext={(v) => patch({ ...v, step: 1 })} />}
            {step === 1 && (
              <ServicesStep
                tenant={tenant}
                saving={saving}
                onBack={() => patch({ step: 0 })}
                onNext={(v) => patch({ ...v, step: 2 })}
              />
            )}
            {step === 2 && (
              <AgentStep
                tenant={tenant}
                saving={saving}
                onBack={() => patch({ step: 1 })}
                onNext={(v) => patch({ ...v, step: 3 })}
              />
            )}
            {step === 3 && (
              <CalendarStep
                tenant={tenant}
                justConnected={searchParams.get('google') === 'connected'}
                onBack={() => patch({ step: 2 })}
                onNext={() => patch({ step: 4 })}
              />
            )}
            {step === 4 && (
              <PhoneStep tenant={tenant} saving={saving} onBack={() => patch({ step: 3 })} onNext={() => patch({ step: 5 })} />
            )}
            {step === 5 && (
              <DoneStep
                tenant={tenant}
                saving={saving}
                onBack={() => patch({ step: 4 })}
                onFinish={() => patch({ completed: true })}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- Stepper ----------------
function Stepper({ current }: { current: Step }) {
  return (
    <div className="bg-white border border-line rounded-card p-4 md:sticky md:top-6 md:self-start">
      <div className="display uppercase text-[11px] tracking-[.09em] text-muted font-semibold mb-3">Steps</div>
      <ol className="space-y-1">
        {STEPS.map((s) => {
          const state = s.key < current ? 'done' : s.key === current ? 'current' : 'todo';
          return (
            <li key={s.key} className="flex items-center gap-2.5">
              <span
                className={`w-6 h-6 grid place-items-center rounded-full text-[12px] font-bold ${
                  state === 'done'
                    ? 'bg-brand-green text-white'
                    : state === 'current'
                      ? 'bg-amber text-[#3a1c00]'
                      : 'bg-slate-100 text-muted'
                }`}
              >
                {state === 'done' ? '✓' : s.key + 1}
              </span>
              <div className="min-w-0">
                <div className={`text-[14px] font-semibold ${state === 'current' ? 'text-ink' : 'text-muted'}`}>
                  {s.title}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="bg-brand-red-soft border border-brand-red rounded-card p-4 text-[#c02a2f] mb-4">
      <div className="font-bold display mb-1">Something went wrong</div>
      <div className="text-[14px]">{message}</div>
    </div>
  );
}

// ---------------- Steps ----------------

function BusinessStep({
  tenant,
  saving,
  onNext,
}: {
  tenant: TenantConfig;
  saving: boolean;
  onNext: (v: Partial<TenantConfig>) => void;
}) {
  const [name, setName] = useState(tenant.name);
  const [trade, setTrade] = useState(tenant.trade);
  const [serviceArea, setServiceArea] = useState(tenant.serviceArea);
  const [contractorEmail, setContractorEmail] = useState(tenant.contractorEmail ?? '');
  const [hours, setHours] = useState<Record<string, string>>(
    (tenant.hours as Record<string, string>) ?? {
      mon: '7-6', tue: '7-6', wed: '7-6', thu: '7-6', fri: '7-6', sat: '8-2', sun: 'emergency',
    },
  );

  return (
    <SectionCard title="Business" hint="Set the basics. You can change these later in Your agent.">
      <Field label="Business name">
        <input className={INPUT} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rapid Rooter Plumbing" />
      </Field>
      <Field label="Trade">
        <select className={INPUT} value={trade} onChange={(e) => setTrade(e.target.value)}>
          <option value="plumbing">Plumbing</option>
          <option value="hvac">HVAC</option>
          <option value="electrical">Electrical</option>
          <option value="other">Other</option>
        </select>
      </Field>
      <Field label="Service area">
        <input
          className={INPUT}
          value={serviceArea}
          onChange={(e) => setServiceArea(e.target.value)}
          placeholder="e.g. Austin, TX (30-mile radius)"
        />
      </Field>
      <Field label="Where should booking notifications land? (your email)">
        <input
          className={INPUT}
          value={contractorEmail}
          onChange={(e) => setContractorEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </Field>

      <div className="mt-2">
        <div className="display text-[12px] uppercase tracking-[.07em] text-muted font-semibold mb-2">
          Hours (per day — free text: "7-6", "closed", "emergency")
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DAYS.map((d) => (
            <Field key={d} label={d.toUpperCase()}>
              <input
                className={INPUT}
                value={hours[d] ?? ''}
                onChange={(e) => setHours({ ...hours, [d]: e.target.value })}
              />
            </Field>
          ))}
        </div>
      </div>

      <StepActions>
        <button
          disabled={saving || !name || !serviceArea}
          onClick={() => onNext({ name, trade, serviceArea, contractorEmail, hours })}
          className="btn-amber"
        >
          {saving ? 'Saving…' : 'Continue'}
        </button>
      </StepActions>
    </SectionCard>
  );
}

function ServicesStep({
  tenant,
  saving,
  onBack,
  onNext,
}: {
  tenant: TenantConfig;
  saving: boolean;
  onBack: () => void;
  onNext: (v: Partial<TenantConfig>) => void;
}) {
  const [servicesText, setServicesText] = useState((tenant.services ?? []).join('\n') || 'drain cleaning\nwater heater install/repair\nleak detection');
  const [pricingText, setPricingText] = useState(
    Object.entries((tenant.pricingRanges ?? {}) as Record<string, string>)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n') || 'drain_clear: $150-350\nwater_heater: $1200-2800\nleak_repair: $200-600',
  );

  const save = () => {
    const services = servicesText.split('\n').map((s) => s.trim()).filter(Boolean);
    const pricingRanges: Record<string, string> = {};
    for (const line of pricingText.split('\n')) {
      const m = /^\s*([^:]+):\s*(.+)$/.exec(line);
      if (m && m[1] && m[2]) pricingRanges[m[1].trim()] = m[2].trim();
    }
    onNext({ services, pricingRanges });
  };

  return (
    <SectionCard title="Services + pricing" hint="Ranges only. The agent will never quote firm prices — it always defers to your tech on site.">
      <Field label="Services (one per line)">
        <textarea className={`${INPUT} font-mono text-[13px]`} rows={5} value={servicesText} onChange={(e) => setServicesText(e.target.value)} />
      </Field>
      <Field label="Pricing ranges (service: range, one per line)">
        <textarea className={`${INPUT} font-mono text-[13px]`} rows={5} value={pricingText} onChange={(e) => setPricingText(e.target.value)} />
      </Field>
      <StepActions>
        <button onClick={onBack} className="btn-ghost">Back</button>
        <button disabled={saving} onClick={save} className="btn-amber">
          {saving ? 'Saving…' : 'Continue'}
        </button>
      </StepActions>
    </SectionCard>
  );
}

function AgentStep({
  tenant,
  saving,
  onBack,
  onNext,
}: {
  tenant: TenantConfig;
  saving: boolean;
  onBack: () => void;
  onNext: (v: Partial<TenantConfig>) => void;
}) {
  const [transferNumber, setTransferNumber] = useState(tenant.transferNumber ?? '');
  const [forwardingMode, setForwardingMode] = useState<'full' | 'overflow'>(tenant.forwardingMode);

  return (
    <SectionCard title="Agent behavior" hint="Where should the agent transfer emergencies, and how should it answer your line?">
      <Field label="Transfer number (your cell, in +1... format)">
        <input
          className={INPUT}
          value={transferNumber}
          onChange={(e) => setTransferNumber(e.target.value)}
          placeholder="+15125559876"
        />
      </Field>
      <Field label="Forwarding mode">
        <select
          className={INPUT}
          value={forwardingMode}
          onChange={(e) => setForwardingMode(e.target.value as 'full' | 'overflow')}
        >
          <option value="overflow">Overflow (recommended) — AI only answers when you don't</option>
          <option value="full">Full — AI answers every call</option>
        </select>
      </Field>
      <StepActions>
        <button onClick={onBack} className="btn-ghost">Back</button>
        <button disabled={saving || !transferNumber} onClick={() => onNext({ transferNumber, forwardingMode })} className="btn-amber">
          {saving ? 'Saving…' : 'Continue'}
        </button>
      </StepActions>
    </SectionCard>
  );
}

function CalendarStep({
  tenant,
  justConnected,
  onBack,
  onNext,
}: {
  tenant: TenantConfig;
  justConnected: boolean;
  onBack: () => void;
  onNext: () => void;
}) {
  const [status, setStatus] = useState<'unknown' | 'connected' | 'not-connected'>('unknown');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    api
      .googleStatus()
      .then((s) => setStatus(s.connected ? 'connected' : 'not-connected'))
      .catch(() => setStatus('not-connected'));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh, justConnected]);

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      const { url } = await api.googleConnect();
      window.location.href = url;
    } catch (e) {
      setError(String((e as Error).message ?? e));
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Connect Google Calendar" hint="The AI books appointments straight into your calendar. Housecall Pro and Jobber wire in later.">
      {status === 'connected' ? (
        <div className="bg-brand-green-soft border border-[#bfe6cd] text-[#0c7a3c] rounded-lg p-3 text-sm">
          ✓ Google Calendar connected. Bookings will land on your primary calendar.
        </div>
      ) : (
        <div className="bg-slate-100 rounded-lg p-4">
          <div className="text-sm mb-3">
            You'll be redirected to Google to grant calendar access. We only read availability and create events.
          </div>
          <button onClick={connect} disabled={busy} className="btn-amber">
            {busy ? 'Redirecting…' : 'Connect Google Calendar'}
          </button>
          {error && <div className="text-[13px] text-[#c02a2f] mt-2">{error}</div>}
        </div>
      )}
      {tenant.schedulingProvider !== 'google' && (
        <div className="text-[12px] text-muted mt-2">
          You can also connect Housecall Pro or Jobber later — coming in Phase 4.
        </div>
      )}

      <StepActions>
        <button onClick={onBack} className="btn-ghost">Back</button>
        <button onClick={onNext} disabled={status !== 'connected'} className="btn-amber">
          Continue
        </button>
      </StepActions>
    </SectionCard>
  );
}

function PhoneStep({
  tenant,
  saving,
  onBack,
  onNext,
}: {
  tenant: TenantConfig;
  saving: boolean;
  onBack: () => void;
  onNext: () => void;
}) {
  const [assistantOk, setAssistantOk] = useState(!!tenant.vapiAssistantId);
  const [assistantErr, setAssistantErr] = useState<string | null>(null);
  const [assistantBusy, setAssistantBusy] = useState(false);

  const [numbers, setNumbers] = useState<VapiNumber[]>([]);
  const [numbersErr, setNumbersErr] = useState<string | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(tenant.vapiPhoneNumberId ?? null);
  const [attachBusy, setAttachBusy] = useState(false);

  const provision = async () => {
    setAssistantBusy(true);
    setAssistantErr(null);
    try {
      const r = await api.provisionVapiAssistant();
      if (!r.ok) throw new Error(r.error ?? 'provisioning failed');
      setAssistantOk(true);
    } catch (e) {
      setAssistantErr(String((e as Error).message ?? e));
    } finally {
      setAssistantBusy(false);
    }
  };

  const loadNumbers = useCallback(async () => {
    setNumbersErr(null);
    try {
      const r = await api.listVapiNumbers();
      setNumbers(r.numbers);
    } catch (e) {
      setNumbersErr(String((e as Error).message ?? e));
    }
  }, []);

  useEffect(() => {
    if (assistantOk) loadNumbers();
  }, [assistantOk, loadNumbers]);

  const attach = async () => {
    if (!chosenId) return;
    const chosen = numbers.find((n) => n.id === chosenId);
    if (!chosen) return;
    setAttachBusy(true);
    try {
      await api.attachVapiNumber(chosen.id, chosen.number);
      onNext();
    } catch (e) {
      setNumbersErr(String((e as Error).message ?? e));
    } finally {
      setAttachBusy(false);
    }
  };

  return (
    <SectionCard title="Provision your AI number" hint="We create a Vapi assistant tuned to your business, then attach a phone number you already own on Vapi.">
      <div className="space-y-4">
        <div className={`rounded-lg p-4 border ${assistantOk ? 'bg-brand-green-soft border-[#bfe6cd]' : 'bg-slate-100 border-line'}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-sm">1. Create your Vapi assistant</div>
              <div className="text-muted text-[13px] mt-0.5">
                {assistantOk
                  ? `Ready — assistant id ${tenant.vapiAssistantId ?? ''}`
                  : 'One-click. Uses the config you just filled in.'}
              </div>
            </div>
            {assistantOk ? (
              <span className="text-[#0c7a3c] font-bold">✓</span>
            ) : (
              <button onClick={provision} disabled={assistantBusy} className="btn-amber">
                {assistantBusy ? 'Creating…' : 'Create assistant'}
              </button>
            )}
          </div>
          {assistantErr && <div className="text-[13px] text-[#c02a2f] mt-2">{assistantErr}</div>}
        </div>

        <div className="rounded-lg p-4 bg-slate-100 border border-line">
          <div className="font-semibold text-sm mb-1">2. Attach a phone number</div>
          <div className="text-muted text-[13px] mb-3">
            Buy a US number in Vapi first (Dashboard → Phone Numbers → Buy Number ~$2/mo), then pick it here.
          </div>
          {!assistantOk ? (
            <div className="text-muted text-[13px]">Create the assistant first.</div>
          ) : numbers.length === 0 ? (
            <div className="flex items-center gap-3">
              <div className="text-muted text-[13px]">
                {numbersErr ? numbersErr : 'No numbers found on your Vapi account yet.'}
              </div>
              <button onClick={loadNumbers} className="btn-ghost text-sm">Refresh</button>
            </div>
          ) : (
            <div className="space-y-2">
              {numbers.map((n) => (
                <label
                  key={n.id}
                  className={`flex items-center gap-3 bg-white border rounded-lg p-3 cursor-pointer ${
                    chosenId === n.id ? 'border-amber ring-2 ring-amber' : 'border-line'
                  }`}
                >
                  <input
                    type="radio"
                    checked={chosenId === n.id}
                    onChange={() => setChosenId(n.id)}
                  />
                  <div className="flex-1">
                    <div className="font-mono text-[14px]">{n.number || n.id}</div>
                    {n.assistantId && n.assistantId !== tenant.vapiAssistantId && (
                      <div className="text-[12px] text-muted">
                        Currently attached to a different assistant — attaching will move it.
                      </div>
                    )}
                  </div>
                </label>
              ))}
              <div className="flex gap-2 pt-1">
                <button onClick={loadNumbers} className="btn-ghost text-sm">Refresh list</button>
                <button
                  onClick={attach}
                  disabled={!chosenId || attachBusy}
                  className="btn-amber text-sm"
                >
                  {attachBusy ? 'Attaching…' : 'Attach + continue'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <StepActions>
        <button onClick={onBack} className="btn-ghost">Back</button>
        <button onClick={onNext} disabled={saving} className="btn-ghost">
          Skip for now
        </button>
      </StepActions>
    </SectionCard>
  );
}

function DoneStep({
  tenant,
  saving,
  onBack,
  onFinish,
}: {
  tenant: TenantConfig;
  saving: boolean;
  onBack: () => void;
  onFinish: () => void;
}) {
  return (
    <SectionCard title="You're ready" hint="Test the agent, then hand callers your AI number.">
      <div className="bg-slate-900 text-white rounded-lg p-5 text-center">
        <div className="display uppercase text-[11px] tracking-[.1em] text-[#ffb877] font-semibold">Your AI number</div>
        <div className="display text-[32px] font-extrabold mt-1">
          {tenant.aiNumber ?? 'not attached yet'}
        </div>
        {tenant.aiNumber && (
          <a href={`tel:${tenant.aiNumber.replace(/[^\d+]/g, '')}`} className="inline-block mt-3 bg-amber text-[#3a1c00] font-semibold rounded-lg px-4 py-2 text-sm">
            Call to test
          </a>
        )}
      </div>
      <ul className="mt-4 text-[14px] leading-relaxed space-y-2">
        <li>✓ Business + hours saved</li>
        <li>✓ Services + pricing ranges configured</li>
        <li>✓ Emergency + transfer rules set</li>
        <li>{tenant.schedulingProvider === 'google' ? '✓' : '○'} Calendar connected</li>
        <li>{tenant.vapiAssistantId ? '✓' : '○'} Vapi assistant provisioned</li>
        <li>{tenant.aiNumber ? '✓' : '○'} AI number attached</li>
      </ul>
      <StepActions>
        <button onClick={onBack} className="btn-ghost">Back</button>
        <button onClick={onFinish} disabled={saving} className="btn-amber">
          {saving ? 'Finishing…' : 'Go to dashboard'}
        </button>
      </StepActions>
    </SectionCard>
  );
}

// ---------------- Shared UI ----------------
const INPUT =
  'w-full bg-white border border-line rounded-[10px] px-3.5 py-2.5 text-[14.5px] focus:outline-none focus:ring-2 focus:ring-amber';

function SectionCard({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-line rounded-card p-5 md:p-6">
      <div className="mb-4">
        <div className="display text-xl font-bold">{title}</div>
        {hint && <div className="text-muted text-[13px] mt-1">{hint}</div>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="display text-[12px] uppercase tracking-[.07em] text-muted font-semibold mb-1.5">{label}</div>
      {children}
    </label>
  );
}

function StepActions({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-2.5 pt-4">{children}</div>;
}
