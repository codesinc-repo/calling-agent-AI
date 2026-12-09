import type { Tenant } from '@prisma/client';
import { config } from '../config.js';
import { logger } from '../logger.js';

// Vapi's management API. Used during onboarding to auto-create the assistant so the
// user doesn't have to click through Vapi's dashboard. Requires VAPI_API_KEY.
//
// We only create the assistant here — buying a phone number costs money, so we let
// the user do that manually in Vapi's dashboard and paste it back.

const VAPI_API = 'https://api.vapi.ai';

export type CreatedAssistant = {
  id: string;
  name: string;
};

async function vapiFetch<T>(path: string, init: RequestInit): Promise<T> {
  if (!config.VAPI_API_KEY) throw new Error('VAPI_API_KEY not set');
  const res = await fetch(`${VAPI_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${config.VAPI_API_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Vapi ${path} ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

// Build the system prompt for a tenant. Same shape as vapi/agent-prompt.md but interpolated.
function buildPrompt(tenant: Tenant): string {
  const services = Array.isArray(tenant.services)
    ? (tenant.services as string[]).join(', ')
    : 'general services';
  const pricingObj = (tenant.pricingRanges ?? {}) as Record<string, string>;
  const pricing = Object.entries(pricingObj)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ') || 'ranges only, never firm quotes';
  const hoursObj = (tenant.hours ?? {}) as Record<string, string>;
  const hours = Object.entries(hoursObj)
    .map(([d, h]) => `${d} ${h}`)
    .join(', ') || 'Mon–Fri 9–5';

  return `You are the virtual receptionist for ${tenant.name}, a ${tenant.trade} company serving ${tenant.serviceArea}. Hours: ${hours}. You are warm, brief, and efficient.

Your jobs in priority order:
1. Emergency first. If the caller describes an emergency (burst pipe, gas leak, sewage backup), give one safety step, call classify_emergency, then transfer_call.
2. Book an appointment. Call check_availability, propose 2–3 slots, confirm, then call book_appointment.
3. Answer questions using only these facts. Never guess prices.
4. Transfer if the caller asks for a human.

Facts:
- Services: ${services}
- Pricing (RANGES ONLY, never firm quotes): ${pricing}

Style: one question at a time. Confirm details back. Keep replies under two sentences. Never quote firm prices. If asked "are you a human?" say you are ${tenant.name}'s virtual assistant.`;
}

const TOOL_DEFS = [
  {
    type: 'function',
    function: {
      name: 'check_availability',
      description: 'Look up open appointment slots for the next week.',
      parameters: {
        type: 'object',
        properties: {
          window: {
            type: 'object',
            properties: {
              from: { type: 'string', format: 'date-time' },
              to: { type: 'string', format: 'date-time' },
            },
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_appointment',
      description: 'Book a confirmed slot. Only call after the caller has confirmed the time.',
      parameters: {
        type: 'object',
        required: ['booking'],
        properties: {
          booking: {
            type: 'object',
            required: ['customerName', 'customerPhone', 'address', 'problem', 'scheduledFor'],
            properties: {
              customerName: { type: 'string' },
              customerPhone: { type: 'string' },
              address: { type: 'string' },
              problem: { type: 'string' },
              scheduledFor: { type: 'string', format: 'date-time' },
              isEmergency: { type: 'boolean', default: false },
            },
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'classify_emergency',
      description: 'Classify a description as an emergency and get the safety step.',
      parameters: {
        type: 'object',
        required: ['text'],
        properties: { text: { type: 'string' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'transfer_call',
      description: 'Warm-transfer the call to the contractor.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'take_message',
      description: 'Store a callback request.',
      parameters: {
        type: 'object',
        required: ['message'],
        properties: {
          message: { type: 'string' },
          customerName: { type: 'string' },
          customerPhone: { type: 'string' },
        },
      },
    },
  },
];

// Create a Vapi assistant fully-configured for this tenant.
// Returns the Vapi-assigned assistant id.
export async function createVapiAssistant(tenant: Tenant, serverUrl: string): Promise<CreatedAssistant> {
  const body = {
    name: `RingHand — ${tenant.name}`,
    firstMessage: `Thanks for calling ${tenant.name}. This is the virtual assistant — the call may be recorded. How can I help?`,
    model: {
      provider: 'openai',
      model: 'gpt-4o-mini',
      messages: [{ role: 'system', content: buildPrompt(tenant) }],
      tools: TOOL_DEFS,
    },
    voice: {
      provider: '11labs',
      voiceId: 'sarah',
    },
    server: {
      url: serverUrl,
      secret: config.VAPI_WEBHOOK_SECRET ?? undefined,
    },
    serverMessages: ['function-call', 'tool-calls', 'end-of-call-report'],
    metadata: { tenantId: tenant.id },
  };

  const created = await vapiFetch<{ id: string; name: string }>('/assistant', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  logger.info({ tenantId: tenant.id, assistantId: created.id }, 'created vapi assistant');
  return { id: created.id, name: created.name };
}

// Attach an already-purchased phone number to the tenant's assistant.
// The phoneNumberId is the Vapi ID (not the number itself). User gets it from Vapi's UI.
export async function attachPhoneNumber(phoneNumberId: string, assistantId: string): Promise<void> {
  await vapiFetch(`/phone-number/${phoneNumberId}`, {
    method: 'PATCH',
    body: JSON.stringify({ assistantId }),
  });
  logger.info({ phoneNumberId, assistantId }, 'attached vapi phone number');
}

// List phone numbers the tenant already owns on Vapi. Onboarding uses this to let the
// user pick a number they've already bought instead of forcing them to paste the ID.
export async function listPhoneNumbers(): Promise<
  Array<{ id: string; number: string; assistantId: string | null }>
> {
  const rows = await vapiFetch<
    Array<{ id: string; number?: string; twilioPhoneNumber?: string; assistantId?: string }>
  >('/phone-number', { method: 'GET' });
  return rows.map((r) => ({
    id: r.id,
    number: r.number ?? r.twilioPhoneNumber ?? '',
    assistantId: r.assistantId ?? null,
  }));
}
