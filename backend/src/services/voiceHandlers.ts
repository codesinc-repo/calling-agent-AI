import type { Tenant } from '@prisma/client';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { classifyEmergency, type EmergencyDecision } from './emergency.js';
import { getSchedulingProvider } from './scheduling/index.js';
import type { Slot } from './scheduling/types.js';

// Voice function handlers — plain functions shared by every voice-platform integration
// (Retell, Bland, Vapi). The routing/adapter layer picks the tenant + parses arguments,
// then calls these. This keeps business logic out of route files.

export async function resolveTenant(args: { tenantId?: string; aiNumber?: string }): Promise<Tenant | null> {
  if (args.tenantId) return prisma.tenant.findUnique({ where: { id: args.tenantId } });
  if (args.aiNumber) return prisma.tenant.findFirst({ where: { aiNumber: args.aiNumber } });
  return null;
}

export async function handleCheckAvailability(
  tenant: Tenant,
  window?: { from?: string; to?: string },
): Promise<{ slots: Slot[] }> {
  const provider = getSchedulingProvider(tenant);
  const slots = await provider.getAvailability(tenant, window);
  return { slots };
}

export type BookingInput = {
  customerName: string;
  customerPhone: string;
  address: string;
  problem: string;
  scheduledFor: string;
  isEmergency?: boolean;
};

export async function handleBook(
  tenant: Tenant,
  booking: BookingInput,
): Promise<{ ok: true; confirmationId: string; bookingId: string }> {
  const provider = getSchedulingProvider(tenant);
  const { confirmationId } = await provider.createBooking(tenant, booking);

  const row = await prisma.booking.create({
    data: {
      tenantId: tenant.id,
      customerName: booking.customerName,
      customerPhone: booking.customerPhone,
      address: booking.address,
      problem: booking.problem,
      scheduledFor: new Date(booking.scheduledFor),
      isEmergency: !!booking.isEmergency,
      confirmationId,
    },
  });

  logger.info({ bookingId: row.id, tenantId: tenant.id }, 'booking created via voice tool');
  return { ok: true, confirmationId, bookingId: row.id };
}

export function handleClassifyEmergency(tenant: Tenant, text: string): EmergencyDecision {
  return classifyEmergency(text, tenant.emergencyRules);
}

export function handleTransfer(tenant: Tenant): { transferNumber: string | null } {
  return { transferNumber: tenant.transferNumber };
}

export async function handleTakeMessage(
  tenant: Tenant,
  args: { message: string; customerName?: string; customerPhone?: string },
): Promise<{ ok: true }> {
  logger.info(
    { tenantId: tenant.id, msg: args.message, name: args.customerName },
    'callback message captured',
  );
  // TODO: persist messages in their own table + notify the contractor.
  return { ok: true };
}
