import type { Tenant } from '@prisma/client';
import { GoogleCalendarProvider } from './google.js';
import type { SchedulingProvider } from './types.js';

export type { SchedulingProvider, Slot, BookingInput, BookingResult } from './types.js';

export function getSchedulingProvider(tenant: Tenant): SchedulingProvider {
  switch (tenant.schedulingProvider) {
    case 'google':
      return new GoogleCalendarProvider();
    // TODO Phase 4: 'housecallpro' -> new HousecallProProvider();
    // TODO Phase 4: 'jobber'       -> new JobberProvider();
    default:
      return new GoogleCalendarProvider();
  }
}
