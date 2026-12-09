import crypto from 'node:crypto';
import { config } from '../config.js';

// Retell signs webhooks with HMAC-SHA256 over the raw request body using RETELL_WEBHOOK_SECRET.
// Verify the signature before trusting anything in the payload.
export function verifyRetellSignature(rawBody: Buffer | undefined, signature: string): boolean {
  if (!config.RETELL_WEBHOOK_SECRET) {
    // Dev mode: no secret configured yet — accept but warn (caller logs).
    return config.NODE_ENV !== 'production';
  }
  if (!rawBody || !signature) return false;

  const expected = crypto
    .createHmac('sha256', config.RETELL_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signature.replace(/^sha256=/, ''), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
