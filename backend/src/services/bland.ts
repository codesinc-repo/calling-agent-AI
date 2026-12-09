import crypto from 'node:crypto';
import { config } from '../config.js';

// Bland signs webhook payloads with an HMAC-SHA256 over the raw body when you set a signing
// secret in the Bland dashboard (Settings → Webhooks → Signing Secret). The header they send
// is "x-webhook-signature" (hex-encoded). We verify it before trusting anything in the body.
//
// If BLAND_WEBHOOK_SECRET isn't set (dev), we allow the request through in non-production so
// you can wire things up before turning on signing.
export function verifyBlandSignature(rawBody: Buffer | undefined, signature: string): boolean {
  if (!config.BLAND_WEBHOOK_SECRET) {
    return config.NODE_ENV !== 'production';
  }
  if (!rawBody || !signature) return false;

  const expected = crypto
    .createHmac('sha256', config.BLAND_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signature.replace(/^sha256=/, ''), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
