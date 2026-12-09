import { Router } from 'express';
import type { Request } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { getNotifier } from '../services/notifier.js';
import { verifyVapiSignature } from '../services/vapi.js';
import {
  handleBook,
  handleCheckAvailability,
  handleClassifyEmergency,
  handleTakeMessage,
  handleTransfer,
  resolveTenant,
} from '../services/voiceHandlers.js';

export const vapiRouter = Router();

// Vapi sends every event (function calls, end-of-call, status updates, assistant requests)
// to a single "server URL" configured on the assistant. This route dispatches by message.type.
// Docs: https://docs.vapi.ai/server-url
vapiRouter.post('/server', async (req, res) => {
  const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
  const headers = Object.fromEntries(
    Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  ) as Record<string, string | undefined>;
  if (!verifyVapiSignature(raw, headers)) {
    logger.warn('rejected vapi webhook: bad signature');
    return res.status(401).json({ error: 'bad_signature' });
  }

  const parsed = envelopeSchema.safeParse(req.body);
  if (!parsed.success) {
    logger.warn({ err: parsed.error.flatten() }, 'vapi bad envelope');
    return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });
  }

  const { message } = parsed.data;
  const dialedNumber = extractDialedNumber(message);
  const phoneNumberId = extractPhoneNumberId(message);

  try {
    switch (message.type) {
      case 'function-call':
        return res.json(await handleFunctionCall(dialedNumber, phoneNumberId, message.functionCall!));
      case 'tool-calls':
        return res.json(await handleToolCalls(dialedNumber, phoneNumberId, message.toolCalls ?? []));
      case 'end-of-call-report':
        return res.json(await handleEndOfCall(dialedNumber, message));
      case 'status-update':
      case 'speech-update':
      case 'transcript':
      case 'hang':
      case 'conversation-update':
        // Non-actionable notifications; ack.
        return res.json({ ok: true });
      case 'assistant-request':
        // Vapi asks us for an assistant config per-call. We don't dynamically build assistants
        // (yet), so let Vapi fall back to the assistant already attached to the number.
        return res.json({});
      default:
        logger.info({ type: message.type }, 'vapi: unhandled message type — ack');
        return res.json({ ok: true });
    }
  } catch (err) {
    logger.error({ err }, 'vapi server error');
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ---------------------------------------------------------------------------
// Dispatch: function-call (single) — legacy Vapi format.
// ---------------------------------------------------------------------------
async function handleFunctionCall(
  dialedNumber: string | undefined,
  phoneNumberId: string | null,
  fc: { name: string; parameters: Record<string, unknown> },
): Promise<{ result: unknown } | { error: string }> {
  const tenant = await resolveByDialed(dialedNumber, fc.parameters, phoneNumberId);
  if (!tenant) {
    logger.warn({ dialedNumber, phoneNumberId, tool: fc.name }, 'vapi function-call: tenant not found');
    return { error: 'tenant_not_found' };
  }

  const result = await runTool(tenant, fc.name, fc.parameters);
  return { result };
}

// ---------------------------------------------------------------------------
// Dispatch: tool-calls (batch) — the newer Vapi format. Response must include a result per call.
// ---------------------------------------------------------------------------
async function handleToolCalls(
  dialedNumber: string | undefined,
  phoneNumberId: string | null,
  toolCalls: Array<{
    id: string;
    type?: string;
    function?: { name: string; arguments?: unknown };
  }>,
): Promise<{ results: Array<{ toolCallId: string; result: unknown }> }> {
  const results: Array<{ toolCallId: string; result: unknown }> = [];

  for (const tc of toolCalls) {
    if (!tc.function) {
      results.push({ toolCallId: tc.id, result: { error: 'no_function' } });
      continue;
    }
    const args = normalizeArgs(tc.function.arguments);
    const tenant = await resolveByDialed(dialedNumber, args, phoneNumberId);
    if (!tenant) {
      logger.warn({ dialedNumber, phoneNumberId, tool: tc.function.name }, 'vapi tool-calls: tenant not found');
      results.push({ toolCallId: tc.id, result: { error: 'tenant_not_found' } });
      continue;
    }
    try {
      const out = await runTool(tenant, tc.function.name, args);
      results.push({ toolCallId: tc.id, result: out });
    } catch (err) {
      logger.error({ err, tool: tc.function.name }, 'vapi tool handler failed');
      results.push({ toolCallId: tc.id, result: { error: String((err as Error).message ?? err) } });
    }
  }
  return { results };
}

// Every voice tool routes through here.
async function runTool(
  tenant: Awaited<ReturnType<typeof resolveTenant>>,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  if (!tenant) return { error: 'tenant_not_found' };
  switch (name) {
    case 'check_availability':
      return handleCheckAvailability(tenant, args.window as { from?: string; to?: string } | undefined);
    case 'book_appointment': {
      const booking = (args.booking ?? args) as Parameters<typeof handleBook>[1];
      return handleBook(tenant, booking);
    }
    case 'classify_emergency':
      return handleClassifyEmergency(tenant, String(args.text ?? ''));
    case 'transfer_call':
      return handleTransfer(tenant);
    case 'take_message':
      return handleTakeMessage(tenant, {
        message: String(args.message ?? ''),
        customerName: args.customerName as string | undefined,
        customerPhone: args.customerPhone as string | undefined,
      });
    default:
      return { error: `unknown_tool:${name}` };
  }
}

// ---------------------------------------------------------------------------
// Dispatch: end-of-call-report — save call, fire notifications.
// ---------------------------------------------------------------------------
async function handleEndOfCall(
  dialedNumber: string | undefined,
  m: z.infer<typeof messageSchema>,
): Promise<{ ok: true; callId?: string }> {
  const to = dialedNumber ?? m.call?.phoneNumber?.number ?? '';
  const phoneNumberId =
    (m.call?.phoneNumber as { id?: string } | undefined)?.id ??
    (m.call as { phoneNumberId?: string } | undefined)?.phoneNumberId ??
    null;
  logger.info(
    { to, phoneNumberId, callId: m.call?.id, phoneNumberField: m.call?.phoneNumber, customer: m.call?.customer },
    'vapi end-of-call: resolving tenant',
  );
  const tenant = await prisma.tenant.findFirst({
    where: {
      OR: [
        ...(to ? [{ aiNumber: to }] : []),
        ...(phoneNumberId ? [{ vapiPhoneNumberId: phoneNumberId }] : []),
      ],
    },
  });
  if (!tenant) {
    logger.warn({ to, phoneNumberId, call: m.call }, 'vapi end-of-call: no tenant for dialed number');
    return { ok: true };
  }
  logger.info({ tenantId: tenant.id, tenantName: tenant.name }, 'vapi end-of-call: tenant found');

  const artifact = m.artifact ?? {};
  const transcript = m.transcript ?? artifact.transcript ?? null;
  const recordingUrl = m.recordingUrl ?? artifact.recordingUrl ?? null;
  const durationSec = Math.round(
    m.durationSeconds ??
      (m.call?.startedAt && m.call?.endedAt
        ? (new Date(m.call.endedAt).getTime() - new Date(m.call.startedAt).getTime()) / 1000
        : 0),
  );

  const callId = m.call?.id ?? `vapi-${Date.now()}`;
  const bookingId = extractBookingId(m);
  const outcome = deriveOutcome(m, !!bookingId);

  const stored = await prisma.call.upsert({
    where: { retellCallId: callId },
    create: {
      tenantId: tenant.id,
      retellCallId: callId,
      fromNumber: m.call?.customer?.number ?? 'unknown',
      startedAt: m.call?.startedAt ? new Date(m.call.startedAt) : new Date(),
      endedAt: m.call?.endedAt ? new Date(m.call.endedAt) : new Date(),
      durationSec,
      outcome,
      transcript: normalizeTranscript(transcript),
      recordingUrl,
      summary: m.summary ?? null,
      billableMin: durationSec / 60,
      bookingId,
    },
    update: {
      endedAt: m.call?.endedAt ? new Date(m.call.endedAt) : new Date(),
      durationSec,
      outcome,
      transcript: normalizeTranscript(transcript),
      recordingUrl,
      summary: m.summary ?? null,
      billableMin: durationSec / 60,
      bookingId,
    },
  });

  if (bookingId) {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (booking) {
      await getNotifier()
        .notify(booking, tenant)
        .catch((err) => logger.error({ err }, 'booking notify failed'));
    }
  }

  logger.info({ callId: stored.id, outcome, provider: 'vapi' }, 'vapi call ingested');
  return { ok: true, callId: stored.id };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
async function resolveByDialed(
  dialed: string | undefined,
  args: Record<string, unknown>,
  phoneNumberId?: string | null,
): Promise<Awaited<ReturnType<typeof resolveTenant>>> {
  const tenantId = typeof args.tenantId === 'string' ? args.tenantId : undefined;
  const aiNumber = typeof args.aiNumber === 'string' ? args.aiNumber : dialed;
  const t = await resolveTenant({ tenantId, aiNumber });
  if (t) return t;
  if (phoneNumberId) {
    return prisma.tenant.findFirst({ where: { vapiPhoneNumberId: phoneNumberId } });
  }
  return null;
}

function extractDialedNumber(m: z.infer<typeof messageSchema>): string | undefined {
  return m.call?.phoneNumber?.number ?? undefined;
}

function extractPhoneNumberId(m: z.infer<typeof messageSchema>): string | null {
  const pn = m.call?.phoneNumber as { id?: string } | undefined;
  return pn?.id ?? (m.call as { phoneNumberId?: string } | undefined)?.phoneNumberId ?? null;
}

function normalizeArgs(a: unknown): Record<string, unknown> {
  if (!a) return {};
  if (typeof a === 'string') {
    try {
      return JSON.parse(a) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof a === 'object') return a as Record<string, unknown>;
  return {};
}

function extractBookingId(m: z.infer<typeof messageSchema>): string | null {
  const md = m.call?.metadata as Record<string, unknown> | undefined;
  if (md && typeof md.bookingId === 'string') return md.bookingId;
  const analysis = (m.analysis ?? {}) as Record<string, unknown>;
  if (typeof analysis.bookingId === 'string') return analysis.bookingId as string;
  return null;
}

function deriveOutcome(m: z.infer<typeof messageSchema>, hasBooking: boolean): string {
  const analysis = (m.analysis ?? {}) as Record<string, unknown>;
  const explicit = typeof analysis.outcome === 'string' ? (analysis.outcome as string).toLowerCase() : null;
  if (explicit) return explicit;
  if (hasBooking) return 'booked';
  const s = (m.summary ?? '').toLowerCase();
  if (/emergency|burst|gas leak|911/.test(s)) return 'emergency';
  if (/transfer/.test(s)) return 'transferred';
  return 'message';
}

function normalizeTranscript(t: string | null): string | null {
  if (!t) return null;
  // Vapi transcripts often come as "AI: ...\nUser: ..." — normalize to our agent/caller shape.
  return t
    .split('\n')
    .map((line) => {
      const m = /^(ai|assistant|agent|user|human|caller):\s*(.*)$/i.exec(line);
      if (!m) return line;
      const role = /^(ai|assistant|agent)/i.test(m[1] ?? '') ? 'agent' : 'caller';
      return `${role}: ${m[2] ?? ''}`;
    })
    .join('\n');
}

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------
const messageSchema = z.object({
  type: z.string(),
  functionCall: z
    .object({ name: z.string(), parameters: z.record(z.unknown()).default({}) })
    .optional(),
  toolCalls: z
    .array(
      z.object({
        id: z.string(),
        type: z.string().optional(),
        function: z
          .object({ name: z.string(), arguments: z.unknown().optional() })
          .optional(),
      }),
    )
    .optional(),
  call: z
    .object({
      id: z.string().optional(),
      type: z.string().optional(),
      phoneNumber: z
        .object({ number: z.string().optional(), id: z.string().optional() })
        .passthrough()
        .optional(),
      phoneNumberId: z.string().optional(),
      customer: z
        .object({ number: z.string().optional() })
        .passthrough()
        .optional(),
      startedAt: z.string().optional(),
      endedAt: z.string().optional(),
      metadata: z.record(z.unknown()).optional(),
    })
    .passthrough()
    .optional(),
  transcript: z.string().optional().nullable(),
  summary: z.string().optional().nullable(),
  recordingUrl: z.string().url().optional().nullable(),
  durationSeconds: z.number().optional(),
  artifact: z
    .object({
      transcript: z.string().optional().nullable(),
      recordingUrl: z.string().url().optional().nullable(),
      messages: z.array(z.record(z.unknown())).optional(),
    })
    .partial()
    .optional(),
  analysis: z.record(z.unknown()).optional().nullable(),
});

const envelopeSchema = z.object({
  message: messageSchema,
});
