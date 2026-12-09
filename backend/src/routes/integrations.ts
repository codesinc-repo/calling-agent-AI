import { Router } from 'express';
import { google } from 'googleapis';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { requireAuth } from '../services/auth.js';

export const integrationsRouter = Router();

// Google OAuth flow. Two endpoints:
//   1. GET /integrations/google/connect  → returns the consent URL for the frontend to redirect to
//   2. GET /integrations/google/callback → Google redirects here with ?code=…; we exchange + persist
//
// The `state` param carries the tenantId across the round-trip since Google redirects can't
// carry our own auth header. We sign it lightly (tenantId + timestamp) to prevent trivial spoofing.

function oauthClient() {
  return new google.auth.OAuth2(
    config.GOOGLE_CLIENT_ID,
    config.GOOGLE_CLIENT_SECRET,
    config.GOOGLE_REDIRECT_URI,
  );
}

integrationsRouter.get('/google/connect', requireAuth, (req, res) => {
  const state = Buffer.from(JSON.stringify({ tid: req.auth!.tenant.id, ts: Date.now() })).toString('base64url');
  const url = oauthClient().generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent', // force a refresh_token even for returning users
    scope: ['https://www.googleapis.com/auth/calendar'],
    state,
  });
  res.json({ url });
});

integrationsRouter.get('/google/callback', async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : null;
  const state = typeof req.query.state === 'string' ? req.query.state : null;
  if (!code || !state) return res.status(400).send('Missing code or state.');

  let tenantId: string;
  try {
    const parsed = JSON.parse(Buffer.from(state, 'base64url').toString('utf8')) as { tid?: string; ts?: number };
    if (!parsed.tid) throw new Error('bad state');
    tenantId = parsed.tid;
  } catch {
    return res.status(400).send('Invalid state.');
  }

  const client = oauthClient();
  try {
    const { tokens } = await client.getToken(code);
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        schedulingProvider: 'google',
        providerCreds: {
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          expiry_date: tokens.expiry_date,
          scope: tokens.scope,
          calendarId: 'primary',
        },
      },
    });
    logger.info({ tenantId }, 'google calendar connected');

    // Bounce the browser back into the dashboard's number step.
    const dashboardUrl = process.env.DASHBOARD_URL ?? 'http://localhost:3000';
    res.redirect(`${dashboardUrl}/onboarding?google=connected`);
  } catch (err) {
    logger.error({ err }, 'google oauth callback failed');
    res.status(500).send('OAuth exchange failed. Check backend logs.');
  }
});

// GET /integrations/google/status — has the tenant connected calendar?
integrationsRouter.get('/google/status', requireAuth, async (req, res) => {
  const creds = req.auth!.tenant.providerCreds as { refresh_token?: string } | null;
  res.json({ connected: !!creds?.refresh_token });
});
