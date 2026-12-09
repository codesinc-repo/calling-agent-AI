import { Router } from 'express';
import { createClerkClient } from '@clerk/backend';
import { z } from 'zod';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { requireAuth } from '../services/auth.js';
import { getNotifier } from '../services/notifier.js';
import { attachPhoneNumber, createVapiAssistant, listPhoneNumbers } from '../services/vapiAdmin.js';
import { config } from '../config.js';

// Resolve the signed-in user's real email. Prefers the local User row; falls back to Clerk API
// if we stored the "@no-email.clerk" placeholder before backfill ran.
async function activeUserEmail(clerkId: string | undefined, fallback: string | null): Promise<string | null> {
  if (fallback && !fallback.endsWith('@no-email.clerk') && !fallback.endsWith('@ringhand.local')) {
    return fallback;
  }
  if (!clerkId || !config.CLERK_SECRET_KEY) return null;
  try {
    const c = createClerkClient({ secretKey: config.CLERK_SECRET_KEY });
    const u = await c.users.getUser(clerkId);
    return u.primaryEmailAddress?.emailAddress ?? u.emailAddresses[0]?.emailAddress ?? null;
  } catch {
    return null;
  }
}

export const dashboardRouter = Router();

// Every dashboard endpoint is scoped to the authenticated tenant.
dashboardRouter.use(requireAuth);

// GET /dashboard/summary
dashboardRouter.get('/summary', async (req, res) => {
  const tenant = req.auth!.tenant;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - 7);
  weekStart.setHours(0, 0, 0, 0);

  const [monthBookings, monthCalls, monthEmergencies, weekBookings, weekCalls, recentCalls] =
    await Promise.all([
      prisma.booking.findMany({
        where: { tenantId: tenant.id, createdAt: { gte: monthStart }, status: { not: 'cancelled' } },
        select: { id: true, isEmergency: true, createdAt: true, scheduledFor: true },
      }),
      prisma.call.count({ where: { tenantId: tenant.id, startedAt: { gte: monthStart } } }),
      prisma.call.count({
        where: { tenantId: tenant.id, startedAt: { gte: monthStart }, outcome: 'emergency' },
      }),
      prisma.booking.count({
        where: { tenantId: tenant.id, createdAt: { gte: weekStart }, status: { not: 'cancelled' } },
      }),
      prisma.call.count({ where: { tenantId: tenant.id, startedAt: { gte: weekStart } } }),
      prisma.call.findMany({
        where: { tenantId: tenant.id },
        orderBy: { startedAt: 'desc' },
        take: 6,
        include: { booking: true },
      }),
    ]);

  const avgJobValue = 449;
  const jobsBooked = monthBookings.length;
  const recoveredRevenue = jobsBooked * avgJobValue;
  const afterHoursBookings = monthBookings.filter((b) => {
    const h = new Date(b.createdAt).getHours();
    return h < 7 || h >= 18;
  }).length;
  const afterHoursPct = jobsBooked > 0 ? Math.round((afterHoursBookings / jobsBooked) * 100) : 0;

  res.json({
    business: {
      name: tenant.name,
      trade: tenant.trade,
      forwardingMode: tenant.forwardingMode,
      aiNumber: tenant.aiNumber,
    },
    hero: { recoveredRevenue, jobsBooked, afterHoursPct, missedThisWeek: 0, avgJobValue },
    stats: {
      jobsBooked,
      jobsBookedDelta: weekBookings,
      callsAnswered: monthCalls,
      callsAnsweredPct: monthCalls > 0 ? 100 : 0,
      weekCalls,
      emergenciesRouted: monthEmergencies,
    },
    recentCalls: recentCalls.map(serializeCallRow),
  });
});

dashboardRouter.get('/calls', async (req, res) => {
  const tenant = req.auth!.tenant;
  const outcome = typeof req.query.outcome === 'string' ? req.query.outcome : undefined;
  const rows = await prisma.call.findMany({
    where: { tenantId: tenant.id, ...(outcome && outcome !== 'all' ? { outcome } : {}) },
    orderBy: { startedAt: 'desc' },
    take: 200,
    include: { booking: true },
  });
  res.json({ calls: rows.map(serializeCallRow) });
});

dashboardRouter.get('/calls/:id', async (req, res) => {
  const tenant = req.auth!.tenant;
  const call = await prisma.call.findFirst({
    where: { id: req.params.id, tenantId: tenant.id },
    include: { booking: true },
  });
  if (!call) return res.status(404).json({ error: 'call_not_found' });
  res.json({ call: serializeCallDetail(call) });
});

// Vapi's stored recording URL is a direct R2 URL that requires auth. We proxy through
// Vapi's official recording endpoints. Per Vapi's OpenAPI spec these are the only ones
// that actually exist:
//   GET /call/{id}/mono-recording        (default recording)
//   GET /call/{id}/stereo-recording      (opt-in — stereo separation of caller vs assistant)
// Each responds either with audio bytes or 302 → short-lived signed URL (fetch follows it).
// If mono fails, we retry with stereo before surfacing the real error.
dashboardRouter.get('/calls/:id/recording', async (req, res) => {
  const tenant = req.auth!.tenant;
  const call = await prisma.call.findFirst({
    where: { id: req.params.id, tenantId: tenant.id },
    select: { retellCallId: true, recordingUrl: true },
  });
  if (!call?.retellCallId && !call?.recordingUrl) {
    return res.status(404).json({ error: 'no_recording' });
  }

  const vapiCallId = call.retellCallId && /^[0-9a-f-]{20,}$/i.test(call.retellCallId)
    ? call.retellCallId
    : null;

  if (!vapiCallId || !config.VAPI_API_KEY) return res.status(404).json({ error: 'no_recording' });

  // Track responses so we can surface the primary (mono) error if all attempts fail —
  // the primary endpoint's error is what actually explains the failure.
  const attempts: Array<{ variant: string; status: number; body?: string }> = [];

  for (const variant of ['mono-recording', 'stereo-recording'] as const) {
    const r = await fetch(`https://api.vapi.ai/call/${vapiCallId}/${variant}`, {
      headers: { Authorization: `Bearer ${config.VAPI_API_KEY}` },
    }).catch((err) => {
      logger.warn({ err, vapiCallId, variant }, 'vapi recording fetch threw');
      return null;
    });
    if (!r) continue;

    const ct = r.headers.get('content-type') ?? '';
    if (r.ok && r.body && (ct.startsWith('audio/') || ct === 'application/octet-stream')) {
      logger.info({ vapiCallId, variant, ct }, 'vapi recording streaming');
      res.setHeader('Content-Type', ct.startsWith('audio/') ? ct : 'audio/wav');
      const len = r.headers.get('content-length');
      if (len) res.setHeader('Content-Length', len);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      const nodeStream = (await import('node:stream')).Readable.fromWeb(r.body as never);
      return nodeStream.pipe(res);
    }

    const body = await r.text().catch(() => undefined);
    attempts.push({ variant, status: r.status, body: body?.slice(0, 400) });
    logger.warn(
      { vapiCallId, variant, status: r.status, ct, body: body?.slice(0, 200) },
      'vapi recording endpoint failed',
    );
  }

  // Surface the primary (mono) attempt's error since that's the canonical endpoint.
  // If the primary threw before responding, fall back to whatever we captured.
  const primary = attempts[0] ?? attempts[attempts.length - 1];
  const { hint, reason } = interpretVapiRecordingError(primary?.status, primary?.body);

  return res.status(primary?.status ?? 502).json({
    error: 'upstream_failed',
    reason,
    upstreamStatus: primary?.status,
    upstreamBody: primary?.body,
    hint,
    attempts,
  });
});

function interpretVapiRecordingError(status?: number, body?: string): { hint: string; reason: string } {
  const b = (body ?? '').toLowerCase();
  if (b.includes('retention window') || b.includes('call history')) {
    return {
      reason: 'retention_expired',
      hint: 'This call is older than your Vapi plan\'s recording retention window. The transcript is still saved, but Vapi has deleted the audio file.',
    };
  }
  if (b.includes('not found') || status === 404) {
    return {
      reason: 'not_found',
      hint: 'Vapi has no recording for this call. Most likely the call was too short (< a few seconds) or recording is disabled on the assistant.',
    };
  }
  if (b.includes('processing') || b.includes('still')) {
    return {
      reason: 'processing',
      hint: 'Recording is still being processed by Vapi. Wait 30–60 seconds and try again.',
    };
  }
  if (status === 400) {
    return {
      reason: 'bad_request',
      hint: 'Vapi rejected the request. Recording may be disabled on this assistant.',
    };
  }
  if (status === 401 || status === 403) {
    return {
      reason: 'unauthorized',
      hint: 'Vapi API key is invalid or lacks permission to fetch recordings.',
    };
  }
  return { reason: 'unknown', hint: `Vapi returned ${status ?? 'no response'}.` };
}

dashboardRouter.get('/bookings', async (req, res) => {
  const tenant = req.auth!.tenant;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const bookings = await prisma.booking.findMany({
    where: { tenantId: tenant.id, ...(status && status !== 'all' ? { status } : {}) },
    orderBy: { scheduledFor: 'desc' },
    take: 200,
  });
  res.json({
    bookings: bookings.map((b) => ({
      id: b.id,
      customerName: b.customerName,
      customerPhone: b.customerPhone,
      address: b.address,
      problem: b.problem,
      scheduledFor: b.scheduledFor.toISOString(),
      confirmationId: b.confirmationId,
      isEmergency: b.isEmergency,
      status: b.status,
      createdAt: b.createdAt.toISOString(),
    })),
  });
});

const patchBookingSchema = z.object({
  status: z.enum(['scheduled', 'cancelled', 'completed']).optional(),
  scheduledFor: z.string().datetime().optional(),
});

dashboardRouter.patch('/bookings/:id', async (req, res) => {
  const tenant = req.auth!.tenant;
  const parsed = patchBookingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });

  const existing = await prisma.booking.findFirst({ where: { id: req.params.id, tenantId: tenant.id } });
  if (!existing) return res.status(404).json({ error: 'booking_not_found' });

  const updated = await prisma.booking.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.scheduledFor ? { scheduledFor: new Date(parsed.data.scheduledFor) } : {}),
    },
  });
  res.json({ booking: updated });
});

dashboardRouter.get('/tenant', async (req, res) => {
  const t = req.auth!.tenant;
  res.json({
    tenant: {
      id: t.id,
      name: t.name,
      trade: t.trade,
      serviceArea: t.serviceArea,
      hours: t.hours,
      emergencyRules: t.emergencyRules,
      pricingRanges: t.pricingRanges,
      services: t.services,
      aiNumber: t.aiNumber,
      transferNumber: t.transferNumber,
      contractorEmail: t.contractorEmail,
      forwardingMode: t.forwardingMode,
      schedulingProvider: t.schedulingProvider,
      planId: t.planId,
      onboardingCompleted: t.onboardingCompleted,
      onboardingStep: t.onboardingStep,
      vapiAssistantId: t.vapiAssistantId,
      vapiPhoneNumberId: t.vapiPhoneNumberId,
    },
  });
});

const putTenantSchema = z.object({
  name: z.string().min(1).optional(),
  trade: z.string().optional(),
  serviceArea: z.string().optional(),
  hours: z.record(z.any()).optional(),
  emergencyRules: z.record(z.any()).optional(),
  pricingRanges: z.record(z.any()).optional(),
  services: z.array(z.string()).optional(),
  transferNumber: z.string().optional(),
  contractorEmail: z.string().email().optional(),
  forwardingMode: z.enum(['full', 'overflow']).optional(),
  aiNumber: z.string().optional(),
});

dashboardRouter.put('/tenant', async (req, res) => {
  const tenant = req.auth!.tenant;
  const parsed = putTenantSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });

  const updated = await prisma.tenant.update({
    where: { id: tenant.id },
    data: parsed.data,
  });
  res.json({ ok: true, tenant: { id: updated.id, name: updated.name } });
});

dashboardRouter.get('/billing', async (req, res) => {
  const tenant = req.auth!.tenant;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const calls = await prisma.call.findMany({
    where: { tenantId: tenant.id, startedAt: { gte: monthStart } },
    select: { billableMin: true },
  });
  const usedMin = calls.reduce((acc, c) => acc + (c.billableMin ?? 0), 0);

  const PLANS: Record<string, { name: string; price: number; includedMin: number; overagePerMin: number }> = {
    trial:   { name: 'Trial',   price: 0,   includedMin: 50,   overagePerMin: 0.40 },
    starter: { name: 'Starter', price: 199, includedMin: 500,  overagePerMin: 0.40 },
    pro:     { name: 'Pro',     price: 399, includedMin: 1500, overagePerMin: 0.35 },
  };
  const plan = PLANS[tenant.planId] ?? PLANS.trial!;

  res.json({
    plan: {
      id: tenant.planId,
      name: plan.name,
      priceMonthly: plan.price,
      includedMin: plan.includedMin,
      overagePerMin: plan.overagePerMin,
    },
    usage: {
      usedMin: Math.round(usedMin * 10) / 10,
      remainingMin: Math.max(0, plan.includedMin - usedMin),
      overageMin: Math.max(0, usedMin - plan.includedMin),
      callsThisMonth: calls.length,
    },
    invoices: [],
  });
});

// POST /dashboard/test-notification — fires a fake booking through the configured notifier.
dashboardRouter.post('/test-notification', async (req, res) => {
  const tenant = req.auth!.tenant;
  const fake = {
    id: 'test',
    tenantId: tenant.id,
    customerName: 'Test Customer',
    customerPhone: '+15125550142',
    address: '1420 Oak Bend Dr, Austin, TX',
    problem: 'Water heater diagnostic',
    scheduledFor: new Date(Date.now() + 60 * 60 * 1000),
    confirmationId: 'TEST-0001',
    isEmergency: false,
    status: 'scheduled',
    callId: null,
    createdAt: new Date(),
  } as Parameters<ReturnType<typeof getNotifier>['notify']>[0];

  // Always send the test to the currently signed-in user, not the tenant's default recipient.
  // This makes the button useful for whoever is testing — each teammate sees the email in
  // THEIR inbox, no need to change tenant.contractorEmail.
  const to = await activeUserEmail(req.auth!.user.clerkId ?? undefined, req.auth!.user.email);

  const notifier = getNotifier();
  try {
    await notifier.notify(fake, tenant, to ? { overrideRecipient: to } : undefined);
    res.json({ ok: true, notifier: notifier.name, sentTo: to });
  } catch (e) {
    logger.error({ err: e, notifier: notifier.name }, 'test-notification failed');
    const err = e as { message?: string; code?: string; response?: string };
    res.status(200).json({
      ok: false,
      notifier: notifier.name,
      sentTo: to,
      error: err.message ?? String(e),
      code: err.code,
      response: err.response,
    });
  }
});

// POST /dashboard/provision-assistant — create the Vapi assistant for this tenant.
dashboardRouter.post('/provision-assistant', async (req, res) => {
  const tenant = req.auth!.tenant;
  if (!config.VAPI_API_KEY) return res.status(400).json({ error: 'vapi_api_key_missing' });

  const serverUrl = `${config.PUBLIC_BASE_URL.replace(/\/$/, '')}/vapi/server`;
  try {
    const created = await createVapiAssistant(tenant, serverUrl);
    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data: { vapiAssistantId: created.id, retellAgentId: created.id },
    });
    res.json({ ok: true, assistant: created, tenant: { id: updated.id, vapiAssistantId: updated.vapiAssistantId } });
  } catch (e) {
    logger.error({ err: e }, 'provision assistant failed');
    res.status(500).json({ ok: false, error: String((e as Error).message ?? e) });
  }
});

// GET /dashboard/vapi/numbers — list numbers owned in Vapi that the user can attach.
dashboardRouter.get('/vapi/numbers', async (_req, res) => {
  if (!config.VAPI_API_KEY) return res.status(400).json({ error: 'vapi_api_key_missing' });
  try {
    const rows = await listPhoneNumbers();
    res.json({ numbers: rows });
  } catch (e) {
    res.status(500).json({ error: String((e as Error).message ?? e) });
  }
});

// POST /dashboard/vapi/attach-number — pin a Vapi number to the tenant's assistant.
const attachSchema = z.object({ phoneNumberId: z.string(), aiNumber: z.string() });
dashboardRouter.post('/vapi/attach-number', async (req, res) => {
  const tenant = req.auth!.tenant;
  const parsed = attachSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request' });
  if (!tenant.vapiAssistantId) return res.status(400).json({ error: 'no_assistant' });

  try {
    await attachPhoneNumber(parsed.data.phoneNumberId, tenant.vapiAssistantId);
    const updated = await prisma.tenant.update({
      where: { id: tenant.id },
      data: { vapiPhoneNumberId: parsed.data.phoneNumberId, aiNumber: parsed.data.aiNumber },
    });
    res.json({ ok: true, tenant: { id: updated.id, aiNumber: updated.aiNumber } });
  } catch (e) {
    res.status(500).json({ ok: false, error: String((e as Error).message ?? e) });
  }
});

// ------------------------------------------------------------------
type CallWithBooking = Awaited<ReturnType<typeof prisma.call.findFirstOrThrow>> & {
  booking: Awaited<ReturnType<typeof prisma.booking.findFirstOrThrow>> | null;
};

function serializeCallRow(c: CallWithBooking) {
  return {
    id: c.id,
    outcome: c.outcome,
    fromNumber: c.fromNumber,
    who: c.booking?.customerName ?? formatPhone(c.fromNumber),
    phone: formatPhone(c.fromNumber),
    snippet: c.summary ?? firstLineOfTranscript(c.transcript) ?? 'Call in progress',
    durationSec: c.durationSec,
    duration: formatDuration(c.durationSec),
    startedAt: c.startedAt.toISOString(),
    ago: relativeTime(c.startedAt),
    hasBooking: !!c.bookingId,
  };
}

function serializeCallDetail(c: CallWithBooking) {
  return {
    ...serializeCallRow(c),
    transcript: parseTranscript(c.transcript),
    recordingUrl: c.recordingUrl,
    summary: c.summary,
    booking: c.booking
      ? {
          id: c.booking.id,
          service: c.booking.problem,
          scheduledFor: c.booking.scheduledFor.toISOString(),
          address: c.booking.address,
          confirmationId: c.booking.confirmationId,
          isEmergency: c.booking.isEmergency,
        }
      : null,
  };
}

function formatPhone(p: string): string {
  const digits = p.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return p;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function firstLineOfTranscript(t: string | null): string | null {
  if (!t) return null;
  const first = t.split('\n').find((l) => l.trim().length > 0);
  return first ? first.replace(/^(agent|caller):\s*/i, '').slice(0, 120) : null;
}

function parseTranscript(t: string | null): { role: 'ai' | 'caller'; text: string }[] {
  if (!t) return [];
  return t
    .split('\n')
    .map((line) => {
      const m = /^(agent|caller):\s*(.*)$/i.exec(line);
      if (!m) return null;
      const role = m[1]?.toLowerCase() === 'agent' ? ('ai' as const) : ('caller' as const);
      return { role, text: m[2] ?? '' };
    })
    .filter((x): x is { role: 'ai' | 'caller'; text: string } => !!x);
}

function relativeTime(d: Date): string {
  const diffMs = Date.now() - d.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const days = Math.floor(hr / 24);
  return `${days}d ago`;
}
