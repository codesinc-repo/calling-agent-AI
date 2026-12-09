# RingHand — Retell agent config

Everything needed to spin up the Phase 0 demo agent on Retell + Twilio.

## Files

- **`agent-prompt.md`** — the system prompt. Paste into your Retell agent's System Prompt field. Fill placeholders (`{{business_name}}`, `{{trade}}`, `{{hours}}`, etc.) for the fake demo business.
- **`functions.json`** — function schemas. Register each on the Retell agent, replacing `{PUBLIC_BASE_URL}` with your tunneled backend URL (e.g. `https://abcd.ngrok.app`).
- **`test-scripts.md`** — 10 scripted calls to run before recording the demo.

## Step-by-step (Phase 0)

1. **Create accounts.** Retell AI, Twilio, Google Cloud (Calendar API), Neon (Postgres).
2. **Start the backend.** See [../backend/README.md](../backend/README.md). Run `npm run dev`.
3. **Tunnel the backend** so Retell can reach it: `ngrok http 3001` (or `cloudflared tunnel --url http://localhost:3001`). Copy the HTTPS URL — that's your `PUBLIC_BASE_URL`.
4. **Seed a demo tenant** in Postgres (see below).
5. **Create the Retell agent:**
   - Voice: pick a friendly US voice (ElevenLabs recommended).
   - System prompt: paste `agent-prompt.md` with placeholders filled in.
   - Functions: register the five from `functions.json` with URLs pointing at `${PUBLIC_BASE_URL}/voice/...`.
   - Post-call webhook: `${PUBLIC_BASE_URL}/webhooks/voice/call-ended`.
6. **Buy a Twilio number** and attach it to the Retell agent. Save that number as the tenant's `aiNumber`.
7. **Call the number.** Run the 10 scripts in `test-scripts.md`.
8. **Record the 90-second demo** using the "standard booking" script — this is your sales asset.

## Seed a demo tenant

Quick SQL to unblock Phase 0 (run in Neon SQL editor after `prisma migrate` has created the tables):

```sql
insert into "Tenant" (
  id, name, trade, "serviceArea", hours, "emergencyRules", "pricingRanges", services,
  "aiNumber", "transferNumber", "forwardingMode", "schedulingProvider", "providerCreds",
  "planId", "updatedAt"
) values (
  'demo-tenant-1',
  'Rapid Rooter Plumbing',
  'plumbing',
  'Austin, TX',
  '{"mon":"7-6","tue":"7-6","wed":"7-6","thu":"7-6","fri":"7-6","sat":"8-2","sun":"emergency"}',
  '{"triggers":[]}',
  '{"drain_clear":"$150-350","water_heater":"$1200-2800","leak_repair":"$200-600"}',
  '["drain cleaning","water heater install/repair","leak detection","sewer camera"]',
  '+1512XXXXXXX',   -- your Twilio number
  '+1512YYYYYYY',   -- your cell for transfer testing
  'overflow',
  'google',
  '{"access_token":"...","refresh_token":"...","calendarId":"primary"}',
  'trial',
  now()
);
```

You'll get real Google OAuth tokens after building the `/integrations/google/callback` handler in Phase 2. For Phase 0 you can generate a one-off refresh token with the [Google OAuth Playground](https://developers.google.com/oauthplayground) using scope `https://www.googleapis.com/auth/calendar`.
