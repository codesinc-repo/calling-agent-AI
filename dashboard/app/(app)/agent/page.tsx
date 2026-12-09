'use client';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { ApiError } from '@/components/UiStates';
import { api, type TenantConfig } from '@/lib/api';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export default function AgentPage() {
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [servicesText, setServicesText] = useState('');
  const [pricingText, setPricingText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(() => {
    setError(null);
    api
      .getTenant()
      .then(({ tenant }) => {
        setTenant(tenant);
        setServicesText((tenant.services ?? []).join('\n'));
        setPricingText(
          Object.entries(tenant.pricingRanges ?? {})
            .map(([k, v]) => `${k}: ${v}`)
            .join('\n'),
        );
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const update = <K extends keyof TenantConfig>(key: K, value: TenantConfig[K]) => {
    setTenant((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSaved(false);
  };

  const updateHours = (day: (typeof DAYS)[number], value: string) => {
    setTenant((prev) => (prev ? { ...prev, hours: { ...(prev.hours ?? {}), [day]: value } } : prev));
    setSaved(false);
  };

  const save = async () => {
    if (!tenant) return;
    setSaving(true);
    setError(null);
    try {
      const services = servicesText.split('\n').map((s) => s.trim()).filter(Boolean);
      const pricingRanges: Record<string, string> = {};
      for (const line of pricingText.split('\n')) {
        const m = /^\s*([^:]+):\s*(.+)$/.exec(line);
        if (m && m[1] && m[2]) pricingRanges[m[1].trim()] = m[2].trim();
      }
      await api.updateTenant({
        name: tenant.name,
        trade: tenant.trade,
        serviceArea: tenant.serviceArea,
        hours: tenant.hours ?? {},
        services,
        pricingRanges,
        transferNumber: tenant.transferNumber ?? '',
        forwardingMode: tenant.forwardingMode,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Your agent"
        subtitle="What the agent knows about your business. Changes take effect on the next call."
      />
      <div className="px-4 md:px-[30px] pt-6 pb-16 max-w-[880px]">
        {error && <ApiError message={error} onRetry={load} />}

        {!tenant && !error && (
          <div className="space-y-4">
            <div className="h-40 bg-slate-100 animate-pulse rounded-card" />
            <div className="h-64 bg-slate-100 animate-pulse rounded-card" />
          </div>
        )}

        {tenant && (
          <div className="space-y-6">
            <Section title="Business">
              <Field label="Business name">
                <input
                  value={tenant.name}
                  onChange={(e) => update('name', e.target.value)}
                  className={INPUT_CLASS}
                />
              </Field>
              <Field label="Trade">
                <select
                  value={tenant.trade}
                  onChange={(e) => update('trade', e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="plumbing">Plumbing</option>
                  <option value="hvac">HVAC</option>
                  <option value="electrical">Electrical</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Service area">
                <input
                  value={tenant.serviceArea}
                  onChange={(e) => update('serviceArea', e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="e.g. Austin, TX (30-mile radius)"
                />
              </Field>
            </Section>

            <Section title="Hours" hint="Free-text, one per day. The agent uses this to gate booking and after-hours behavior.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {DAYS.map((d) => (
                  <Field key={d} label={d.toUpperCase()}>
                    <input
                      value={(tenant.hours as Record<string, string> | null)?.[d] ?? ''}
                      onChange={(e) => updateHours(d, e.target.value)}
                      className={INPUT_CLASS}
                      placeholder="e.g. 7-6, closed, emergency"
                    />
                  </Field>
                ))}
              </div>
            </Section>

            <Section title="Services you offer" hint="One per line. Read to callers when asked 'do you do X?'">
              <textarea
                value={servicesText}
                onChange={(e) => {
                  setServicesText(e.target.value);
                  setSaved(false);
                }}
                rows={5}
                className={`${INPUT_CLASS} font-mono text-[13px]`}
              />
            </Section>

            <Section title="Pricing ranges" hint="One per line: service: range. Ranges only — the agent will NEVER quote firm prices.">
              <textarea
                value={pricingText}
                onChange={(e) => {
                  setPricingText(e.target.value);
                  setSaved(false);
                }}
                rows={5}
                className={`${INPUT_CLASS} font-mono text-[13px]`}
                placeholder={`drain_clear: $150-350\nwater_heater: $1200-2800`}
              />
            </Section>

            <Section title="Transfer & forwarding">
              <Field label="Transfer number (your cell)">
                <input
                  value={tenant.transferNumber ?? ''}
                  onChange={(e) => update('transferNumber', e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="+15125559876"
                />
              </Field>
              <Field label="Forwarding mode">
                <select
                  value={tenant.forwardingMode}
                  onChange={(e) =>
                    update('forwardingMode', e.target.value as TenantConfig['forwardingMode'])
                  }
                  className={INPUT_CLASS}
                >
                  <option value="overflow">Overflow (recommended) — AI answers only when you don't</option>
                  <option value="full">Full — AI answers every call</option>
                </select>
              </Field>
            </Section>

            <div className="flex items-center gap-3 sticky bottom-0 bg-paper py-4">
              <button
                onClick={save}
                disabled={saving}
                className="bg-amber text-[#3a1c00] font-semibold rounded-[10px] px-5 py-2.5 text-[14.5px] disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              {saved && <span className="text-brand-green font-semibold text-sm">Saved ✓</span>}
              <button
                onClick={load}
                disabled={saving}
                className="bg-white border border-line text-ink font-semibold rounded-[10px] px-4 py-2.5 text-[14.5px]"
              >
                Discard
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

const INPUT_CLASS =
  'w-full bg-white border border-line rounded-[10px] px-3.5 py-2.5 text-[14.5px] focus:outline-none focus:ring-2 focus:ring-amber';

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-line rounded-card p-5 md:p-6">
      <div className="mb-4">
        <div className="display text-[18px] font-bold">{title}</div>
        {hint && <div className="text-muted text-[13px] mt-1">{hint}</div>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="display text-[12px] uppercase tracking-[.07em] text-muted font-semibold mb-1.5">
        {label}
      </div>
      {children}
    </label>
  );
}
