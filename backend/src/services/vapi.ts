import crypto from 'node:crypto';
import { config } from '../config.js';

// Vapi lets you configure a "server secret" on the assistant. It sends that value back on every
// webhook in the `x-vapi-signature` header (or `x-vapi-secret` on older configs). We accept either.
//
// Vapi's default scheme is a shared-token match (not HMAC), which we handle here.
// If you enable HMAC in Vapi's assistant settings, this also verifies HMAC-SHA256 of the raw body.
export function verifyVapiSignature(rawBody: Buffer | undefined, headers: Record<string, string | undefined>): boolean {
  if (!config.VAPI_WEBHOOK_SECRET) {
    return config.NODE_ENV !== 'production';
  }
  const provided =
    headers['x-vapi-signature'] ??
    headers['x-vapi-secret'] ??
    headers['x-webhook-secret'] ??
    '';
  if (!provided) return false;

  // Shared-token match (the common Vapi default).
  if (safeEqual(provided, config.VAPI_WEBHOOK_SECRET)) return true;

  // HMAC-SHA256 mode.
  if (rawBody) {
    const expected = crypto
      .createHmac('sha256', config.VAPI_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');
    if (safeEqual(expected, provided.replace(/^sha256=/, ''))) return true;
  }

  return false;
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}
