import type { Tenant } from '@prisma/client';
import { google } from 'googleapis';
import { config } from '../../config.js';
import type { BookingInput, BookingResult, SchedulingProvider, Slot } from './types.js';

// Google Calendar is the fallback provider — universal, works before any HCP/Jobber integration.
// Real OAuth token exchange goes through /integrations/google/callback (Phase 2). For Phase 1 we
// accept credentials stored on Tenant.providerCreds as { access_token, refresh_token, calendarId }.
export class GoogleCalendarProvider implements SchedulingProvider {
  private client(tenant: Tenant) {
    const creds = (tenant.providerCreds ?? {}) as {
      access_token?: string;
      refresh_token?: string;
      calendarId?: string;
    };
    const oauth = new google.auth.OAuth2(
      config.GOOGLE_CLIENT_ID,
      config.GOOGLE_CLIENT_SECRET,
      config.GOOGLE_REDIRECT_URI,
    );
    oauth.setCredentials({
      access_token: creds.access_token,
      refresh_token: creds.refresh_token,
    });
    return {
      calendar: google.calendar({ version: 'v3', auth: oauth }),
      calendarId: creds.calendarId ?? 'primary',
    };
  }

  async getAvailability(tenant: Tenant, window?: { from?: string; to?: string }): Promise<Slot[]> {
    const { calendar, calendarId } = this.client(tenant);
    const timeMin = window?.from ?? new Date().toISOString();
    const timeMax =
      window?.to ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    // Ask Google for the busy blocks, then compute open 1-hour slots between 8am–6pm local.
    // This is a first-cut heuristic; per-tenant business hours from tenant.hours would refine it.
    const fb = await calendar.freebusy.query({
      requestBody: { timeMin, timeMax, items: [{ id: calendarId }] },
    });
    const busy = fb.data.calendars?.[calendarId]?.busy ?? [];

    const slots: Slot[] = [];
    const cursor = new Date(timeMin);
    const end = new Date(timeMax);
    while (cursor < end && slots.length < 6) {
      cursor.setMinutes(0, 0, 0);
      const h = cursor.getHours();
      if (h >= 8 && h < 18) {
        const slotEnd = new Date(cursor.getTime() + 60 * 60 * 1000);
        const overlaps = busy.some(
          (b) => new Date(b.start ?? 0) < slotEnd && new Date(b.end ?? 0) > cursor,
        );
        if (!overlaps) slots.push({ start: cursor.toISOString(), end: slotEnd.toISOString() });
      }
      cursor.setHours(cursor.getHours() + 1);
    }
    return slots;
  }

  async createBooking(tenant: Tenant, booking: BookingInput): Promise<BookingResult> {
    const { calendar, calendarId } = this.client(tenant);
    const start = new Date(booking.scheduledFor);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const evt = await calendar.events.insert({
      calendarId,
      requestBody: {
        summary: `${booking.isEmergency ? '[EMERGENCY] ' : ''}${booking.customerName} — ${booking.problem}`,
        description: `Phone: ${booking.customerPhone}\nAddress: ${booking.address}\nProblem: ${booking.problem}`,
        location: booking.address,
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
      },
    });
    return { confirmationId: evt.data.id ?? 'unknown' };
  }
}
