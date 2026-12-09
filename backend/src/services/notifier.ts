import type { Booking, Tenant } from '@prisma/client';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { logger } from '../logger.js';

// Pluggable booking-confirmation delivery. Picks whichever channel you've configured:
//
//   1. Twilio SMS to the caller  — if TWILIO_* env vars are set
//   2. SMTP email (Gmail App Password, Postmark, Mailgun, etc.) — if EMAIL_USER + EMAIL_APP_PASSWORD are set
//   3. Log-only fallback         — always works; the booking still lands in Postgres + calendar
//
// The abstraction lets you flip channels via env without touching booking code.

export type NotifyOptions = {
  // Force delivery to a specific address, bypassing tenant.contractorEmail / env defaults.
  // Used by the "Send test notification" button so the signed-in user always sees the email.
  overrideRecipient?: string;
};

export interface BookingNotifier {
  name: string;
  notify(booking: Booking, tenant: Tenant, opts?: NotifyOptions): Promise<void>;
}

let cached: BookingNotifier | null = null;

export function getNotifier(): BookingNotifier {
  if (cached) return cached;

  if (
    config.TWILIO_ACCOUNT_SID &&
    config.TWILIO_AUTH_TOKEN &&
    config.TWILIO_MESSAGING_SERVICE_SID
  ) {
    cached = new TwilioSmsNotifier();
  } else if (config.EMAIL_USER && config.EMAIL_APP_PASSWORD) {
    cached = new SmtpEmailNotifier();
  } else {
    cached = new LogOnlyNotifier();
  }

  logger.info({ notifier: cached.name }, 'booking notifier selected');
  return cached;
}

class LogOnlyNotifier implements BookingNotifier {
  name = 'log-only';
  async notify(booking: Booking, tenant: Tenant): Promise<void> {
    logger.info(
      {
        notifier: this.name,
        tenant: tenant.name,
        customer: booking.customerName,
        phone: booking.customerPhone,
        when: booking.scheduledFor,
      },
      'BOOKING (no channel configured — set EMAIL_* or TWILIO_* to actually deliver)',
    );
  }
}

class TwilioSmsNotifier implements BookingNotifier {
  name = 'twilio-sms';
  private client: unknown = null;

  private async getClient() {
    if (this.client) return this.client;
    const twilio = (await import('twilio')).default;
    this.client = twilio(config.TWILIO_ACCOUNT_SID!, config.TWILIO_AUTH_TOKEN!);
    return this.client;
  }

  async notify(booking: Booking): Promise<void> {
    const client = (await this.getClient()) as {
      messages: { create: (o: Record<string, unknown>) => Promise<unknown> };
    };
    const when = formatWhen(booking.scheduledFor);
    await client.messages.create({
      to: booking.customerPhone,
      messagingServiceSid: config.TWILIO_MESSAGING_SERVICE_SID,
      body: `You're booked for ${when}. Reply STOP to opt out.`,
    });
  }
}

// SMTP email — works with any SMTP server: Gmail App Password, Postmark, Mailgun, SES, etc.
// For Gmail: EMAIL_SERVICE=gmail + a 16-char App Password from https://myaccount.google.com/apppasswords
class SmtpEmailNotifier implements BookingNotifier {
  name = 'smtp-email';
  private transporter: unknown = null;

  private async getTransporter() {
    if (this.transporter) return this.transporter;
    const nodemailer = (await import('nodemailer')).default;
    // Gmail App Passwords are shown as "xxxx xxxx xxxx xxxx" — strip spaces so nodemailer doesn't 535 auth-fail.
    const pass = (config.EMAIL_APP_PASSWORD ?? '').replace(/\s+/g, '');
    this.transporter =
      config.EMAIL_SERVICE === 'gmail'
        ? nodemailer.createTransport({
            service: 'gmail',
            auth: { user: config.EMAIL_USER!, pass },
          })
        : nodemailer.createTransport({
            host: config.EMAIL_HOST!,
            port: config.EMAIL_PORT ?? 587,
            secure: (config.EMAIL_PORT ?? 587) === 465,
            auth: { user: config.EMAIL_USER!, pass },
          });
    return this.transporter;
  }

  async notify(booking: Booking, tenant: Tenant, opts?: NotifyOptions): Promise<void> {
    const transporter = (await this.getTransporter()) as {
      sendMail: (o: Record<string, unknown>) => Promise<unknown>;
    };
    const to = opts?.overrideRecipient ?? (await resolveRecipient(tenant));
    if (!to) throw new Error('no recipient email — set tenant.contractorEmail or EMAIL_TO');
    const fromName = config.APP_NAME ?? 'RingHand';
    await transporter.sendMail({
      from: `"${fromName}" <${config.EMAIL_USER}>`,
      to,
      subject: `${booking.isEmergency ? '[EMERGENCY] ' : ''}New booking — ${booking.customerName} · ${formatWhen(booking.scheduledFor)}`,
      html: renderBookingEmail(booking, tenant),
    });
    logger.info({ to, tenantId: tenant.id, override: !!opts?.overrideRecipient }, 'sent booking email');
  }
}

// Recipient priority (per-tenant beats env defaults):
//   0. explicit override from caller (test button uses the signed-in user's email)
//   1. tenant owner's User.email — the actual signed-in account
//   2. tenant.contractorEmail — if the owner delegated to a different address in onboarding
//   3. EMAIL_TO env — dev / demo default
//   4. EMAIL_USER env — the SMTP account itself (last resort)
async function resolveRecipient(tenant: Tenant): Promise<string | null> {
  const owner = await prisma.user.findFirst({
    where: { tenantId: tenant.id, role: 'owner' },
    select: { email: true },
  });
  if (owner?.email && !owner.email.endsWith('@no-email.clerk') && !owner.email.endsWith('@ringhand.local')) {
    return owner.email;
  }
  if (tenant.contractorEmail) return tenant.contractorEmail;
  return config.EMAIL_TO ?? config.EMAIL_USER ?? null;
}

function formatWhen(d: Date): string {
  return d.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function renderBookingEmail(booking: Booking, tenant: Tenant): string {
  const when = formatWhen(booking.scheduledFor);
  const emergencyBanner = booking.isEmergency
    ? `<p style="background:#fdeceb;border:1px solid #e5484d;color:#c02a2f;padding:10px 12px;border-radius:8px;font-weight:600;margin:0 0 12px">⚠ Emergency booking</p>`
    : '';
  return `
  <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:20px;color:#1b2230">
    <h2 style="margin:0 0 4px;font-size:20px">New booking — ${escapeHtml(tenant.name)}</h2>
    <p style="color:#6b7688;margin:0 0 16px;font-size:14px">Your agent just booked a job.</p>
    ${emergencyBanner}
    <table style="width:100%;border-collapse:collapse;margin-top:12px;font-size:14px">
      <tr><td style="color:#6b7688;padding:6px 0">Customer</td><td style="text-align:right"><b>${escapeHtml(booking.customerName)}</b></td></tr>
      <tr><td style="color:#6b7688;padding:6px 0">Phone</td><td style="text-align:right"><b>${escapeHtml(booking.customerPhone)}</b></td></tr>
      <tr><td style="color:#6b7688;padding:6px 0">Address</td><td style="text-align:right"><b>${escapeHtml(booking.address)}</b></td></tr>
      <tr><td style="color:#6b7688;padding:6px 0">Problem</td><td style="text-align:right"><b>${escapeHtml(booking.problem)}</b></td></tr>
      <tr><td style="color:#6b7688;padding:6px 0">When</td><td style="text-align:right"><b>${escapeHtml(when)}</b></td></tr>
      ${booking.confirmationId ? `<tr><td style="color:#6b7688;padding:6px 0">Confirmation</td><td style="text-align:right"><b>#${escapeHtml(booking.confirmationId)}</b></td></tr>` : ''}
    </table>
    <p style="color:#6b7688;font-size:12px;margin-top:20px">Sent by RingHand · your AI receptionist</p>
  </div>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}
