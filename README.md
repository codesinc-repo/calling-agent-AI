# RingHand

*Your phone, always answered.* An AI phone receptionist for HVAC & plumbing contractors — answers calls 24/7, books jobs into their scheduling software, triages emergencies, texts confirmations.

Contractors miss ~62% of calls. The average HVAC/plumbing job is ~$4,200. One recovered job pays for a year of service.

## Repository layout

| Path | What |
|---|---|
| [master-execution-plan.md](master-execution-plan.md) | The top-to-bottom plan you work down from. Start here. |
| [ai-receptionist-complete-build-plan.md.pdf](ai-receptionist-complete-build-plan.md.pdf) | Deep technical detail, Parts A–U. |
| [dashboard-mockup.html](dashboard-mockup.html) | The live UI design spec. |
| [Vertical B2B AI Agent Niches for Solo Founders_ 2026 Launch Strategy.pdf](Vertical%20B2B%20AI%20Agent%20Niches%20for%20Solo%20Founders_%202026%20Launch%20Strategy.pdf) | The market research that picked HVAC/plumbing. |
| [backend/](backend/) | Node/TS Express service — voice function endpoints, call-ended webhook, Prisma schema. |
| [dashboard/](dashboard/) | Next.js 15 app — the contractor dashboard, matches the mockup. |
| [vapi/](vapi/) | **Vapi.ai assistant config — the current primary voice platform. Free tier includes a phone number.** |
| [bland/](bland/) | Bland.ai agent config — alternative platform. |
| [retell/](retell/) | Retell agent config — alternative platform (kept for reference). |

## Where you are

**Phase 0 → Phase 1.** No code has been run yet. Scaffolds exist for the backend, dashboard, and Retell agent config, but nothing is wired to real credentials.

## First 7 days (from the master plan)

- [ ] **Day 1** — Sign into Vapi.ai + Google Cloud (for Calendar API). Grab the free-tier phone number in Vapi. Stand up the assistant from [vapi/agent-prompt.md](vapi/agent-prompt.md) + attach the 5 tools from [vapi/tools.json](vapi/tools.json). Place a real call.
- [ ] **Day 2** — Run backend (`cd backend && npm install && npm run dev`). Tunnel with ngrok. Point Vapi's Server URL at `<ngrok>/vapi/server` (see [vapi/README.md](vapi/README.md)). Book a real Google Calendar event via a real call.
- [ ] **Day 3** — End-of-call ingestion is already wired (`POST /vapi/server` handles it). Verify booking notification email lands via Gmail SMTP.
- [ ] **Day 4** — Run the 10 scripted test calls. Tune the prompt.
- [ ] **Day 5** — Record the 90-second demo. Build the list of 30 local HVAC/plumbing contractors.
- [ ] **Day 6–7** — Outreach. Gate: 3+ contractors say "I'd pay."

## Accounts to create (updated for the Bland-first path)

**Now (Phase 0):**
1. **Bland.ai** (voice engine + phone number) — the primary voice platform. Retell is an alternative if you prefer.
2. **Google Cloud** (Calendar API — the fallback scheduling provider)
3. **Neon** or Supabase (Postgres)
4. Gmail with an **App Password** — used for booking notification emails (skip Twilio SMS if it's blocked in your country)

**Phase 2+:**
5. Upstash (Redis) — background jobs
6. Clerk (auth)
7. Stripe (billing) — Phase 3
8. Cloudflare R2 (recording storage)
9. Railway/Render (backend host) + Vercel (dashboard host)
10. Sentry + PostHog
11. GitHub
12. A domain (e.g. ringhand.io)

**Optional / later:**
- **Twilio** — only if you need SMS confirmations to callers (Bland's numbers cover the voice side). Blocked from some countries — Telnyx is a good alternative.
- **OpenAI** — for post-call summarization polish.

## Running the scaffolds

**Backend** (must be started first — the dashboard fetches from it):
```bash
cd backend
cp .env.example .env    # fill DATABASE_URL + ENCRYPTION_KEY minimum
npm install
npm run prisma:generate
npm run prisma:migrate  # creates tables in your Postgres
npm run seed            # loads demo tenant + sample calls
npm run dev             # http://localhost:3001/health
```

**Dashboard** (separate terminal):
```bash
cd dashboard
cp .env.local.example .env.local
npm install
npm run dev             # http://localhost:3000
```

**Retell agent:** See [retell/README.md](retell/README.md).

## What's built vs. what's next

Built:
- Prisma schema (`Tenant`, `User`, `Call`, `Booking`, `UsageRecord`) per Part G of the build plan.
- Voice function endpoints: `check-availability`, `book`, `classify-emergency`, `transfer`, `message`.
- `call-ended` webhook with Retell HMAC signature verification.
- Google Calendar scheduling provider (fallback, universal).
- `SchedulingProvider` interface — Housecall Pro / Jobber adapters drop in behind it (the moat).
- Twilio SMS confirmation on booking.
- Emergency trigger-word classifier with per-tenant overrides.
- Full dashboard home page matching the mockup (Sidebar, Topbar, Hero, StatCards, CallTicket, CallModal).
- Retell agent system prompt + function schemas + 10 test-call scripts.

Not built yet (in phase order):
- Clerk auth + multi-tenant scoping (Phase 2).
- Onboarding wizard + Twilio number auto-provisioning + Retell agent auto-registration (Phase 2).
- Dashboard `/dashboard/*` API + wire the frontend to real data (Phase 2).
- Additional dashboard screens: Calls list, Bookings, Agent settings, Phone number, Billing (Phase 2).
- Stripe subscription + metered overage (Phase 3).
- Housecall Pro + Jobber adapters (Phase 4).
- Attorney-reviewed disclosures + per-state consent (Phase 5).
