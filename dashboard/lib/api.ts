export type Outcome = 'booked' | 'emergency' | 'message' | 'transferred' | 'abandoned';

export type CallRow = {
  id: string;
  outcome: Outcome;
  fromNumber: string;
  who: string;
  phone: string;
  snippet: string;
  durationSec: number;
  duration: string;
  startedAt: string;
  ago: string;
  hasBooking: boolean;
};

export type CallDetail = CallRow & {
  transcript: { role: 'ai' | 'caller'; text: string }[];
  recordingUrl: string | null;
  summary: string | null;
  booking:
    | {
        id: string;
        service: string;
        scheduledFor: string;
        address: string;
        confirmationId: string | null;
        isEmergency: boolean;
      }
    | null;
};

export type BookingRow = {
  id: string;
  customerName: string;
  customerPhone: string;
  address: string;
  problem: string;
  scheduledFor: string;
  confirmationId: string | null;
  isEmergency: boolean;
  status: 'scheduled' | 'cancelled' | 'completed';
  createdAt: string;
};

export type SummaryResponse = {
  business: { name: string; trade: string; forwardingMode: string; aiNumber: string | null };
  hero: {
    recoveredRevenue: number;
    jobsBooked: number;
    afterHoursPct: number;
    missedThisWeek: number;
    avgJobValue: number;
  };
  stats: {
    jobsBooked: number;
    jobsBookedDelta: number;
    callsAnswered: number;
    callsAnsweredPct: number;
    weekCalls: number;
    emergenciesRouted: number;
  };
  recentCalls: CallRow[];
};

export type TenantConfig = {
  id: string;
  name: string;
  trade: string;
  serviceArea: string;
  hours: Record<string, string> | null;
  emergencyRules: unknown;
  pricingRanges: Record<string, string> | null;
  services: string[] | null;
  aiNumber: string | null;
  transferNumber: string | null;
  contractorEmail: string | null;
  forwardingMode: 'full' | 'overflow';
  schedulingProvider: string;
  planId: string;
  onboardingCompleted: boolean;
  onboardingStep: number;
  vapiAssistantId: string | null;
  vapiPhoneNumberId: string | null;
};

export type BillingInfo = {
  plan: {
    id: string;
    name: string;
    priceMonthly: number;
    includedMin: number;
    overagePerMin: number;
  };
  usage: {
    usedMin: number;
    remainingMin: number;
    overageMin: number;
    callsThisMonth: number;
  };
  invoices: unknown[];
};

export type MeResponse = {
  user: { id: string; email: string; clerkId: string | null; role?: string };
  tenant: TenantConfig;
};

export type VapiNumber = { id: string; number: string; assistantId: string | null };

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

// The layout wires this up on mount so every request carries a fresh Clerk JWT.
let tokenGetter: (() => Promise<string | null>) | null = null;
export function setAuthTokenGetter(fn: () => Promise<string | null>) {
  tokenGetter = fn;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = tokenGetter ? await tokenGetter().catch(() => null) : null;
  const url = new URL(path, API_URL);
  const res = await fetch(url.toString(), {
    cache: 'no-store',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  me: () => fetchJson<MeResponse>('/auth/me'),
  patchOnboarding: (patch: Partial<TenantConfig> & { step?: number; completed?: boolean }) =>
    fetchJson<{ tenant: TenantConfig }>('/auth/onboarding', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // Dashboard
  getSummary: () => fetchJson<SummaryResponse>('/dashboard/summary'),
  getCalls: (outcome?: string) =>
    fetchJson<{ calls: CallRow[] }>(`/dashboard/calls${outcome && outcome !== 'all' ? `?outcome=${outcome}` : ''}`),
  getCall: (id: string) => fetchJson<{ call: CallDetail }>(`/dashboard/calls/${id}`),
  getCallRecording: async (id: string): Promise<Blob> => {
    const token = tokenGetter ? await tokenGetter().catch(() => null) : null;
    const url = new URL(`/dashboard/calls/${id}/recording`, API_URL);
    const res = await fetch(url.toString(), {
      cache: 'no-store',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as
        | { hint?: string; reason?: string; upstreamStatus?: number; error?: string }
        | null;
      // Encode the reason in the error name so the UI can render a bespoke state
      // for well-known conditions (e.g. retention_expired) rather than a raw message.
      const err = new Error(
        body?.hint ?? `Recording unavailable (${body?.upstreamStatus ?? res.status})`,
      );
      err.name = body?.reason ?? 'unknown';
      throw err;
    }
    return res.blob();
  },
  getBookings: (status?: string) =>
    fetchJson<{ bookings: BookingRow[] }>(
      `/dashboard/bookings${status && status !== 'all' ? `?status=${status}` : ''}`,
    ),
  updateBooking: (id: string, patch: Partial<Pick<BookingRow, 'status' | 'scheduledFor'>>) =>
    fetchJson<{ booking: BookingRow }>(`/dashboard/bookings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  getTenant: () => fetchJson<{ tenant: TenantConfig }>('/dashboard/tenant'),
  updateTenant: (patch: Partial<TenantConfig>) =>
    fetchJson<{ ok: true; tenant: Pick<TenantConfig, 'id' | 'name'> }>('/dashboard/tenant', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
  getBilling: () => fetchJson<BillingInfo>('/dashboard/billing'),

  // Test + provisioning
  sendTestNotification: () =>
    fetchJson<{ ok: boolean; notifier: string; error?: string; sentTo?: string | null }>(
      '/dashboard/test-notification',
      { method: 'POST', body: '{}' },
    ),
  provisionVapiAssistant: () =>
    fetchJson<{ ok: boolean; assistant?: { id: string; name: string }; error?: string }>(
      '/dashboard/provision-assistant',
      { method: 'POST', body: '{}' },
    ),
  listVapiNumbers: () => fetchJson<{ numbers: VapiNumber[] }>('/dashboard/vapi/numbers'),
  attachVapiNumber: (phoneNumberId: string, aiNumber: string) =>
    fetchJson<{ ok: boolean; error?: string }>('/dashboard/vapi/attach-number', {
      method: 'POST',
      body: JSON.stringify({ phoneNumberId, aiNumber }),
    }),

  // Integrations
  googleConnect: () => fetchJson<{ url: string }>('/integrations/google/connect'),
  googleStatus: () => fetchJson<{ connected: boolean }>('/integrations/google/status'),
};
