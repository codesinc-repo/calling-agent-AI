import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { getSchedulingProvider } from '../services/scheduling/index.js';
import { classifyEmergency } from '../services/emergency.js';

export const voiceRouter = Router();

// Resolve the tenant from either an explicit id or the dialed AI number.
async function resolveTenant(args: { tenantId?: string; aiNumber?: string }) {
  if (args.tenantId) return prisma.tenant.findUnique({ where: { id: args.tenantId } });
  if (args.aiNumber) return prisma.tenant.findFirst({ where: { aiNumber: args.aiNumber } });
  return null;
}

const availabilitySchema = z.object({
  tenantId: z.string().optional(),
  aiNumber: z.string().optional(),
  window: z
    .object({
      from: z.string().datetime().optional(),
      to: z.string().datetime().optional(),
    })
    .optional(),
});

// POST /voice/check-availability — called BY Retell mid-call. Must respond <500ms.
voiceRouter.post('/check-availability', async (req, res) => {
  const parsed = availabilitySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });

  const tenant = await resolveTenant(parsed.data);
  if (!tenant) return res.status(404).json({ error: 'tenant_not_found' });

  const provider = getSchedulingProvider(tenant);
  const slots = await provider.getAvailability(tenant, parsed.data.window);
  res.json({ slots });
});

const bookSchema = z.object({
  tenantId: z.string().optional(),
  aiNumber: z.string().optional(),
  booking: z.object({
    customerName: z.string(),
    customerPhone: z.string(),
    address: z.string(),
    problem: z.string(),
    scheduledFor: z.string().datetime(),
    isEmergency: z.boolean().default(false),
  }),
});

// POST /voice/book — called BY Retell when the caller confirms a slot.
voiceRouter.post('/book', async (req, res) => {
  const parsed = bookSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });

  const tenant = await resolveTenant(parsed.data);
  if (!tenant) return res.status(404).json({ error: 'tenant_not_found' });

  const provider = getSchedulingProvider(tenant);
  const { confirmationId } = await provider.createBooking(tenant, parsed.data.booking);

  const booking = await prisma.booking.create({
    data: {
      tenantId: tenant.id,
      customerName: parsed.data.booking.customerName,
      customerPhone: parsed.data.booking.customerPhone,
      address: parsed.data.booking.address,
      problem: parsed.data.booking.problem,
      scheduledFor: new Date(parsed.data.booking.scheduledFor),
      isEmergency: parsed.data.booking.isEmergency,
      confirmationId,
    },
  });

  logger.info({ bookingId: booking.id, tenantId: tenant.id }, 'booking created via voice function');
  res.json({ ok: true, confirmationId, bookingId: booking.id });
});

const classifySchema = z.object({
  tenantId: z.string().optional(),
  aiNumber: z.string().optional(),
  text: z.string().min(1),
});

// POST /voice/classify-emergency — called BY Retell when trigger words are heard.
voiceRouter.post('/classify-emergency', async (req, res) => {
  const parsed = classifySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });

  const tenant = await resolveTenant(parsed.data);
  if (!tenant) return res.status(404).json({ error: 'tenant_not_found' });

  const decision = classifyEmergency(parsed.data.text, tenant.emergencyRules);
  res.json(decision);
});

const transferSchema = z.object({
  tenantId: z.string().optional(),
  aiNumber: z.string().optional(),
});

// POST /voice/transfer — returns the number to warm-transfer to.
voiceRouter.post('/transfer', async (req, res) => {
  const parsed = transferSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request' });

  const tenant = await resolveTenant(parsed.data);
  if (!tenant?.transferNumber) return res.status(404).json({ error: 'no_transfer_number' });
  res.json({ transferNumber: tenant.transferNumber });
});

const messageSchema = z.object({
  tenantId: z.string().optional(),
  aiNumber: z.string().optional(),
  message: z.string().min(1),
  customerName: z.string().optional(),
  customerPhone: z.string().optional(),
});

// POST /voice/message — the agent couldn't complete a booking; store a callback request.
voiceRouter.post('/message', async (req, res) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request' });

  const tenant = await resolveTenant(parsed.data);
  if (!tenant) return res.status(404).json({ error: 'tenant_not_found' });

  logger.info({ tenantId: tenant.id, msg: parsed.data.message }, 'callback message captured');
  res.json({ ok: true });
});
