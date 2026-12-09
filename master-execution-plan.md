# RingHand — Master Execution Plan (Everything You Need + Every Step)

*Working name: **RingHand** — "your phone, always answered." AI receptionist for HVAC & plumbing contractors.*

This is the single document you work down from top to bottom. It pulls together everything: what you need, the design, and every step from zero to first paying customers. For deep technical detail on any part, see the companion **A-to-Z Build Plan** (Parts A–U). This plan tells you the order and the "done" test for each step.

---

## PART 1 — EVERYTHING YOU NEED (set up once)

### 1A. Accounts to create (in this order)
| # | Service | Why | Cost to start |
|---|---|---|---|
| 1 | **Retell AI** (or Vapi) | The real-time voice engine | Pay-per-min (~$0.08–0.14) |
| 2 | **Twilio** | Phone numbers + SMS + transfers | ~$1–2/number + usage |
| 3 | **OpenAI** (or Anthropic) | The dialogue LLM + call summaries | Usage-based |
| 4 | **Google Cloud** | Calendar API (your fallback booking) | Free tier |
| 5 | **Neon** (or Supabase) | PostgreSQL database | Free tier |
| 6 | **Upstash** | Redis (job queue) | Free tier |
| 7 | **Clerk** | Contractor login / multi-tenant auth | Free tier |
| 8 | **Stripe** | Subscriptions + usage billing | % of revenue |
| 9 | **Cloudflare R2** | Store call recordings | ~free at start |
| 10 | **Resend** (or Postmark) | Email summaries/receipts | Free tier |
| 11 | **Railway/Render** + **Vercel** | Host backend + dashboard | ~$0–20/mo |
| 12 | **Sentry** + **PostHog** | Errors + product analytics | Free tier |
| 13 | **GitHub** | Code | Free |
| 14 | A domain (e.g. ringhand.io) | Brand | ~$12/yr |

### 1B. Accounts for later (don't need day 1)
- **Housecall Pro** / **Jobber** developer access — apply once you have a customer who uses them.
- **Business entity + business bank** (LLC) — before taking real money.
- **A telecom/privacy attorney** — before launch, for ToS + recording disclosure + TCPA review (~$500–2,000 one-time).

### 1C. Skills you're using
Python (the one Python microservice, only if/when you self-host voice), **Node.js/TypeScript** (the whole SaaS), basic React/Next.js (dashboard), Docker (deploy), and comfort reading API docs. You already have the AI-voice fundamentals.

### 1D. Money & time budget
- **Pre-revenue monthly:** ~$100–250 (mostly test minutes + hosting).
- **One-time:** domain + optional attorney ($500–2,000).
- **Time:** ~8–12 weeks part-time to first paying customers; Phase 1 (a working call) in week one.

### 1E. Definition of "ready to build"
✅ Accounts 1–14 created · ✅ repo initialized · ✅ `.env` filled from 1A keys · ✅ you can place a test call to a Retell agent on a Twilio number and hear it talk.

---

## PART 2 — THE DESIGN (simple & useful)

Open **`dashboard-mockup.html`** to see it live. That file *is* the design spec — build the real UI to match it.

### 2A. Who it's for
A plumber or HVAC owner, often on a phone, in a truck, between jobs. Not a tech person. Every screen must be readable at a glance and answer one question: **"is my phone making me money?"**

### 2B. Design system (tokens — already in the mockup)
- **Feel:** a dispatch board. Dependable, high-visibility, field-ready.
- **Color:** slate `#12161f` (nav/hero), hi-vis amber `#ff8a1e` (actions + money), green `#12a150` (booked/jobs), red `#e5484d` (emergency), blue `#3a6ff0` (transfer/info), paper `#f6f7fa` (surface).
- **Type:** Barlow Semi Condensed (display/numbers — highway-signage lineage) + Barlow (body).
- **Signature:** the hero = **"Revenue your agent booked"** — the money made on calls they couldn't pick up. This is the whole pitch and the reason they never cancel.
- **Call records look like dispatch tickets** with a colored left edge by outcome.

### 2C. The screens to build (in build order)
1. **Dashboard (home)** — hero recovered-revenue + 3 stat cards + recent calls. *(mockup shows this)*
2. **Call detail** — recording player + booking box + transcript. *(mockup shows this as a modal)*
3. **Calls list** — filter/search all calls by outcome.
4. **Bookings** — upcoming jobs, reschedule/cancel, export.
5. **Your agent** — plain-language settings: greeting, hours, services, price ranges, emergency rules, transfer number, voice.
6. **Phone number** — their AI number + copy-paste forwarding instructions.
7. **Billing** — plan, usage bar, invoices, upgrade.
8. **Onboarding wizard** — the guided setup (Part 3, Step 6).

### 2D. Copy rules (from the design guide)
Name things by what the contractor controls: "Answering now," "Test my agent," "Listen to recent call" — never "webhook," "agent config," "STT." Buttons say what happens. Errors explain the fix. Empty states invite action ("No calls yet — forward your line to start capturing jobs").

---

## PART 3 — EVERY STEP, IN ORDER

Check each box. Don't start a phase before the previous phase's "done" test passes.

### PHASE 0 — Validate (Week 0) — *before real code*
- [ ] Build ONE Retell demo agent for a fake plumbing company.
- [ ] Give it a Twilio number; make it answer, triage an emergency, and book a slot.
- [ ] Record a 90-second demo call (screen + audio).
- [ ] List 30 local HVAC/plumbing contractors (Google Maps).
- [ ] Cold-call/email/DM them the demo; post in 3–5 trade Facebook groups.
- [ ] **DONE when:** 3+ contractors say "I'd pay for that" or agree to a paid pilot.
- [ ] *If not:* switch trade (veterinary or law-firm intake) before switching category.

### PHASE 1 — One real call works end-to-end (Weeks 1–2)
- [ ] Node + TypeScript + Express repo; `.env` from Part 1A.
- [ ] Prisma + Postgres; create `Tenant`, `Call`, `Booking` tables.
- [ ] Google Calendar OAuth; implement `check-availability` + `book`.
- [ ] Expose them as Retell **functions** (webhook endpoints, <500ms).
- [ ] Author the plumbing agent: greeting, booking flow, emergency flow, guardrails.
- [ ] `call-ended` webhook → save transcript + recording + outcome to `Call`.
- [ ] Twilio SMS confirmation to the caller after a booking.
- [ ] **DONE when:** a real phone call books a real calendar event and the caller gets a confirmation text.

### PHASE 2 — Make it a product (Weeks 3–5)
- [ ] Clerk auth + multi-tenant scoping on every query.
- [ ] Onboarding wizard (business info, hours, services, prices, emergency rules).
- [ ] Auto-provision a Twilio number per tenant.
- [ ] Register each tenant's agent on Retell via API from their config.
- [ ] Build **Dashboard**, **Call detail**, **Calls list**, **Bookings** (match the mockup).
- [ ] Emergency triage + warm transfer to the contractor's cell.
- [ ] Forwarding-instructions screen (overflow/after-hours mode as default).
- [ ] **DONE when:** you can onboard a brand-new business self-serve in <30 min and it takes live calls.

### PHASE 3 — Get paid (Weeks 5–7)
- [ ] Stripe: Starter $199 / Pro $399 / Multi-location — base subscription + metered overage minutes.
- [ ] Record `billableMin` on every call; nightly usage push to Stripe.
- [ ] Usage caps + alerts (never hard-cut a live call).
- [ ] "Revenue your agent booked" widget wired to real bookings (your retention weapon).
- [ ] Recorded-line + AI-assistant **disclosure** in the greeting (compliance start).
- [ ] **DONE when:** a customer can subscribe, get billed correctly, and see their recovered revenue.

### PHASE 4 — Integrate & harden (Weeks 7–10)
- [ ] Build the **Housecall Pro** adapter (or whatever your first customers use).
- [ ] Build the **Jobber** adapter next.
- [ ] Missed-call text-back.
- [ ] Security pass: verify all webhook signatures, encrypt integration tokens, signed recording URLs, per-tenant isolation audit.
- [ ] Latency test: keep function endpoints warm, same region as Retell, <500ms.
- [ ] Sentry alerts: call-volume drop, webhook failures, provider outage → auto-forward to contractor cell as fallback.
- [ ] **DONE when:** bookings land natively in the customer's scheduling tool and the system is secure + monitored.

### PHASE 5 — Compliance & legal (parallel with 3–4, finish before launch)
- [ ] Attorney reviews ToS, privacy policy, recording disclosure, TCPA posture.
- [ ] **Inbound-only** at launch (sidesteps the worst of TCPA); gate any outbound behind explicit consent.
- [ ] Per-state recording-consent handling (two-party states) + AI-disclosure config.
- [ ] Emergency disclaimer (agent is not 911) documented + in-agent.
- [ ] Subprocessor list + retention/deletion policy.
- [ ] **DONE when:** a lawyer has signed off and disclosures are live in every call.

### PHASE 6 — Launch to first paid pilots (Weeks 10–12)
- [ ] Onboard the 3+ validated contractors from Phase 0 at case-study pricing.
- [ ] <48h from "yes" to live for each.
- [ ] After 2–3 weeks, collect hard numbers: calls answered, jobs booked, $ recovered.
- [ ] Turn the best result into a written + video case study.
- [ ] **DONE when:** 3 paying customers live with a documented ROI story.

### PHASE 7 — Grow to $10K MRR (Months 3–12)
- [ ] Publish the case study; lead all outreach with it.
- [ ] Channels: Google-Maps cold outreach, review-mining ("can't reach them"), trade FB groups, LinkedIn.
- [ ] Pursue a reseller/partner deal with Housecall Pro / Jobber.
- [ ] Add SMS follow-up + reminders (consent-gated).
- [ ] Track per-tenant cost so no customer is unprofitable; watch churn signals.
- [ ] **DONE when:** ~20–40 customers × $299–399 = **$10K+ MRR** with <5% monthly logo churn.

---

## PART 4 — WEEKLY CADENCE (how to actually run it)

- **Every day (early):** listen to 3–5 real calls. Fix one prompt/flow issue. This is how the agent gets good.
- **Weekly:** ship one improvement, do 10 outreach touches, review per-tenant cost + call success rate.
- **Monthly:** send each customer their "revenue recovered" number (retention), review churn + margins, pick the next integration.

---

## PART 5 — THE ONE-PAGE "START NOW" (your first 7 days)

1. **Day 1:** Create Retell + Twilio + Google Cloud accounts. Stand up a hello-world agent on a real number; call it.
2. **Day 2:** Node repo + Prisma/Postgres. Implement `check-availability` + `book` on Google Calendar; wire as Retell functions.
3. **Day 3:** `call-ended` webhook stores transcript; Twilio sends the caller a confirmation SMS.
4. **Day 4:** Write the plumbing agent (greeting + booking + emergency + guardrails). Run 10 scripted test calls.
5. **Day 5:** Record the 90-second demo. Build your list of 30 local contractors.
6. **Day 6–7:** Outreach. Book validation calls. **Gate: 3+ "I'd pay."**

When that gate passes, you have a working agent *and* proof people will pay — then roll into Phase 2.

---

### Companion files
- **`ai-receptionist-complete-build-plan.md`** — deep technical detail for every part (A–U).
- **`dashboard-mockup.html`** — the live design to build the UI from.
- **`youtube-ai-saas-nodejs-docs.md`** — the Node backend patterns (queue, Stripe, storage) reused here.

Build Phase 1 first. A real call that books a real job and texts a confirmation is both your product's spine and your sales demo — everything else builds outward from it.
