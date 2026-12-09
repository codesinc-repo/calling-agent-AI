import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { verifyRetellSignature } from '../services/retell.js';
import { verifyBlandSignature } from '../services/bland.js';
import { getNotifier } from '../services/notifier.js';

export const webhooksRouter = Router();

// ============================================================================
// Bland webhook — the current primary voice platform.
// Docs: https://docs.bland.ai/tutorials/webhooks
// Configure this URL in Bland: Settings → Webhooks → Call Completed
//   POST {PUBLIC_BASE_URL}/webhooks/voice/bland
// ============================================================================
const blandCallSchema = z.object({
  call_id: z.string(),
  to: z.string(),                              // dialed AI number
  from: z.string(),                            // caller
  started_at: z.string().optional(),
  end_at: z.string().optional(),
  call_length: z.number().optional(),          // minutes
  corrected_duration: z.number().optional(),   // seconds
  recording_url: z.string().url().optional().nullable(),
  concatenated_transcript: z.string().optional(),
  transcripts: z
    .array(
      z.object({
        user: z.string(),                      // "agent" | "user" | "assistant"
        text: z.string(),
      }),
    )
    .optional(),
  summary: z.string().optional().nullable(),
  analysis: z.record(z.unknown()).optional().nullable(),
  variables: z.record(z.unknown()).optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

webhooksRouter.post('/voice/bland', async (req, res) => {
  const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
  const signature = req.header('x-webhook-signature') ?? req.header('x-bland-signature') ?? '';
  if (!verifyBlandSignature(raw, signature)) {
    logger.warn('rejected bland webhook: bad signature');
    return res.status(401).json({ error: 'bad_signature' });
  }

  const parsed = blandCallSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });

  const p = parsed.data;
  const tenant = await prisma.tenant.findFirst({ where: { aiNumber: p.to } });
  if (!tenant) {
    logger.warn({ to: p.to }, 'bland webhook: no tenant for dialed number');
    return res.status(202).json({ ok: true, note: 'tenant_not_found_ignored' });
  }

  const outcome = deriveOutcome(p);
  const bookingId =
    typeof p.metadata?.bookingId === 'string'
      ? (p.metadata.bookingId as string)
      : typeof p.variables?.bookingId === 'string'
        ? (p.variables.bookingId as string)
        : null;

  const durationSec = Math.round(
    p.corrected_duration ?? (p.call_length ? p.call_length * 60 : 0),
  );
  const transcript =
    p.concatenated_transcript ??
    (p.transcripts
      ? p.transcripts
          .map((t) => `${normalizeSpeaker(t.user)}: ${t.text}`)
          .join('\n')
      : null);

  const stored = await prisma.call.upsert({
    where: { retellCallId: p.call_id },
    create: {
      tenantId: tenant.id,
      retellCallId: p.call_id,
      fromNumber: p.from,
      startedAt: p.started_at ? new Date(p.started_at) : new Date(),
      endedAt: p.end_at ? new Date(p.end_at) : new Date(),
      durationSec,
      outcome,
      transcript,
      recordingUrl: p.recording_url ?? null,
      summary: p.summary ?? null,
      billableMin: durationSec / 60,
      bookingId,
    },
    update: {
      endedAt: p.end_at ? new Date(p.end_at) : new Date(),
      durationSec,
      outcome,
      transcript,
      recordingUrl: p.recording_url ?? null,
      summary: p.summary ?? null,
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

  logger.info({ callId: stored.id, outcome, provider: 'bland' }, 'bland call ingested');
  res.json({ ok: true, callId: stored.id });
});

function deriveOutcome(p: z.infer<typeof blandCallSchema>): string {
  const analysis = p.analysis ?? {};
  const explicit = typeof analysis.outcome === 'string' ? (analysis.outcome as string).toLowerCase() : null;
  if (explicit) return explicit;
  const metadataOutcome =
    typeof p.metadata?.outcome === 'string' ? (p.metadata.outcome as string).toLowerCase() : null;
  if (metadataOutcome) return metadataOutcome;
  if (p.variables?.bookingId || p.metadata?.bookingId) return 'booked';
  const s = (p.summary ?? '').toLowerCase();
  if (/emergency|burst|gas leak|911/.test(s)) return 'emergency';
  if (/transfer/.test(s)) return 'transferred';
  return 'message';
}

function normalizeSpeaker(role: string): 'agent' | 'caller' {
  const r = role.toLowerCase();
  if (r === 'user' || r === 'human' || r === 'caller') return 'caller';
  return 'agent';
}

// ============================================================================
// Retell webhook — kept for anyone who signs up on Retell instead.
// ============================================================================
const retellCallSchema = z.object({
  event: z.string(),
  call: z.object({
    call_id: z.string(),
    from_number: z.string(),
    to_number: z.string().optional(),
    start_timestamp: z.number().optional(),
    end_timestamp: z.number().optional(),
    duration_ms: z.number().optional(),
    transcript: z.string().optional(),
    recording_url: z.string().url().optional(),
    call_analysis: z
      .object({
        call_summary: z.string().optional(),
        user_sentiment: z.string().optional(),
        custom_analysis_data: z.record(z.unknown()).optional(),
      })
      .optional(),
    metadata: z.record(z.unknown()).optional(),
  }),
});

webhooksRouter.post('/voice/call-ended', async (req, res) => {
  const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
  const signature = req.header('x-retell-signature') ?? '';
  if (!verifyRetellSignature(raw, signature)) {
    logger.warn('rejected retell call-ended: bad signature');
    return res.status(401).json({ error: 'bad_signature' });
  }

  const parsed = retellCallSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });

  const { call } = parsed.data;
  const toNumber = call.to_number ?? '';
  const tenant = await prisma.tenant.findFirst({ where: { aiNumber: toNumber } });
  if (!tenant) return res.status(202).json({ ok: true, note: 'tenant_not_found_ignored' });

  const outcome = String(call.call_analysis?.custom_analysis_data?.outcome ?? 'message');
  const bookingId =
    typeof call.metadata?.bookingId === 'string' ? (call.metadata.bookingId as string) : undefined;
  const durationSec = call.duration_ms ? Math.round(call.duration_ms / 1000) : 0;

  const stored = await prisma.call.upsert({
    where: { retellCallId: call.call_id },
    create: {
      tenantId: tenant.id,
      retellCallId: call.call_id,
      fromNumber: call.from_number,
      startedAt: call.start_timestamp ? new Date(call.start_timestamp) : new Date(),
      endedAt: call.end_timestamp ? new Date(call.end_timestamp) : new Date(),
      durationSec,
      outcome,
      transcript: call.transcript,
      recordingUrl: call.recording_url,
      summary: call.call_analysis?.call_summary,
      billableMin: durationSec / 60,
      bookingId,
    },
    update: {
      endedAt: call.end_timestamp ? new Date(call.end_timestamp) : new Date(),
      durationSec,
      outcome,
      transcript: call.transcript,
      recordingUrl: call.recording_url,
      summary: call.call_analysis?.call_summary,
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

  logger.info({ callId: stored.id, outcome, provider: 'retell' }, 'retell call ingested');
  res.json({ ok: true, callId: stored.id });
});
