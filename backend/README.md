# RingHand — backend

Node.js + TypeScript + Express. Serves:
- **Voice function endpoints** (`/voice/*`) — called by Retell mid-call. Must respond in <500ms.
- **Webhooks** (`/webhooks/*`) — post-call ingestion, Twilio SMS status, Stripe events (Phase 3).
- **Dashboard API** (`/dashboard/*`) — Phase 2.

## First run

```bash
cd backend
cp .env.example .env      # fill in DATABASE_URL + ENCRYPTION_KEY at minimum
npm install
npm run prisma:generate
npm run prisma:migrate    # creates the tables in your Postgres
npm run seed              # loads a demo tenant + 5 sample calls so the dashboard has data
npm run dev
```

Then `GET http://localhost:3001/health` should return `{ ok: true }`, and
`GET http://localhost:3001/dashboard/summary?tenantId=demo-tenant-1` should return the seeded data.

## Booking notifications — pick a channel

The backend auto-picks a notifier the first time a booking is confirmed:

1. **Twilio SMS** — if `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` + `TWILIO_MESSAGING_SERVICE_SID` are set. Best UX (customer gets an SMS), but Twilio signup is blocked in some countries.
2. **SMTP email** — if `EMAIL_USER` + `EMAIL_APP_PASSWORD` are set. Works anywhere. Recommended if Twilio isn't available.
3. **Log-only** — the fallback. No message goes out, but the booking still lands in Postgres + the connected calendar. Fine for Phase 0.

Verify your channel works without waiting for a real call: click **Test my agent** on the dashboard → **Send test notification**, or `POST /dashboard/test-notification`.

### Gmail SMTP setup (easiest)

1. Turn on 2-Step Verification on your Google account.
2. Go to https://myaccount.google.com/apppasswords → generate a 16-character app password.
3. Add these to `.env`:
   ```
   APP_NAME=RingHand
   EMAIL_SERVICE=gmail
   EMAIL_USER=you@gmail.com
   EMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx     # paste with or without spaces
   EMAIL_TO=you@gmail.com                     # who receives booking alerts
   ```
4. Restart the backend and click **Send test notification** in the dashboard.

Gmail's daily send limit is 500/day (2000/day for Google Workspace) — plenty for Phase 0/1 volume.

## Wiring Retell

In the Retell dashboard, register these functions on your agent (each targets a URL on your backend, tunneled via ngrok/cloudflared during dev):

| Function | URL |
|---|---|
| `check_availability` | `POST {PUBLIC_BASE_URL}/voice/check-availability` |
| `book_appointment`   | `POST {PUBLIC_BASE_URL}/voice/book` |
| `classify_emergency` | `POST {PUBLIC_BASE_URL}/voice/classify-emergency` |
| `transfer_call`      | `POST {PUBLIC_BASE_URL}/voice/transfer` |
| `take_message`       | `POST {PUBLIC_BASE_URL}/voice/message` |

Post-call webhook: `POST {PUBLIC_BASE_URL}/webhooks/voice/call-ended`. Set `RETELL_WEBHOOK_SECRET` to the shared secret; the route rejects unsigned requests in production.

## Layout

```
src/
  index.ts                  Express bootstrap
  config.ts                 Zod-validated env
  db.ts                     Prisma client
  logger.ts                 pino
  routes/
    voice.ts                Retell function endpoints
    webhooks.ts             call-ended ingestion
  services/
    retell.ts               HMAC signature verification
    sms.ts                  Twilio SMS confirmations
    emergency.ts            trigger-word classifier
    scheduling/
      types.ts              SchedulingProvider interface (the moat)
      index.ts              provider selector
      google.ts             Google Calendar adapter (fallback)
prisma/
  schema.prisma             Tenant / User / Call / Booking / UsageRecord
```

## Not yet built (in phase order)

- **Phase 2:** Clerk auth, onboarding wizard, dashboard API (`/dashboard/*`), Twilio number auto-provisioning.
- **Phase 3:** Stripe subscription + metered usage; nightly usage push.
- **Phase 4:** Housecall Pro + Jobber adapters (drop into `services/scheduling/`).
- **Phase 5:** Attorney-reviewed disclosures, per-state consent handling.
