import type { Tenant } from '@prisma/client';

export type Slot = { start: string; end: string };

export type BookingInput = {
  customerName: string;
  customerPhone: string;
  address: string;
  problem: string;
  scheduledFor: string; // ISO
  isEmergency?: boolean;
};

export type BookingResult = { confirmationId: string };

export interface SchedulingProvider {
  getAvailability(tenant: Tenant, window?: { from?: string; to?: string }): Promise<Slot[]>;
  createBooking(tenant: Tenant, booking: BookingInput): Promise<BookingResult>;
}
