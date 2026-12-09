# RingHand — Vapi.ai setup

Everything to wire up the RingHand demo agent on Vapi. Follow top to bottom.

## Files

- **`agent-prompt.md`** — system prompt (already filled in for Rapid Rooter Plumbing).
- **`tools.json`** — the 5 function tools to attach to the assistant.
- **`README.md`** — this walkthrough.

## Prereqs

1. Backend running: `cd backend && npm run dev` → responds at http://localhost:3001/health.
2. ngrok tunnel to the backend (new terminal): `ngrok http 3001`. Copy the `https://xxxx.ngrok-free.app` URL — that's your `PUBLIC_BASE_URL`.
3. Demo tenant seeded: `npm run seed` in `backend/` (creates `demo-tenant-1`).

## Step-by-step in Vapi

### 1. Create the assistant

On the "Create an Agent" page you're looking at, click **Inbound**. Vapi will spin up a starter assistant.

### 2. Configure the assistant

Open the assistant → walk through these panels:

**Model tab**
- Provider: OpenAI
- Model: GPT-4o-mini (cheap + fast + supports tool calls)
- First Message: `Thanks for calling Rapid Rooter Plumbing. This is the virtual assistant — the call may be recorded. How can I help?`
- System Message: paste the entire body of `agent-prompt.md`

**Voice tab**
- Provider: 11labs (or Playht — free tier friendly)
- Voice: pick a friendly US voice like "Sarah" or "Andrea"

**Functions / Tools tab**
- Click **Add tool** → **Custom** → paste each of the 5 tool definitions from `tools.json` (paste the JSON schema for each `function` block, name and description separately). Do this 5 times.

**Advanced / Server tab** (this is the magic step)
- **Server URL:** `https://xxxx.ngrok-free.app/vapi/server`
  Our backend has ONE endpoint that dispatches every tool call + end-of-call event. You do not configure per-tool URLs.
- **Server Secret:** click generate → copy → add to `backend/.env`:
  ```
  VAPI_WEBHOOK_SECRET=paste_the_secret_here
  ```
  Restart the backend after adding this.

Save the assistant.

### 3. Grab your API key (optional — needed for programmatic access, not for demos)

Vapi → **API Keys** → copy → add to `backend/.env`:
```
VAPI_API_KEY=your_key
```

### 4. Get a phone number (~1 min)

Vapi → **Phone Numbers** → **Buy Number** (free tier includes one US number) → pick a **512** area code (matches Austin demo tenant).

Copy the number, then in Neon SQL editor:
```sql
update "Tenant" set "aiNumber" = '+15125551234' where id = 'demo-tenant-1';
```

Back in Vapi → your phone number → **Inbound Assistant** → select the assistant you just built.

### 5. Test it

**Option A — Test in browser (fastest, no phone needed)**
Vapi → your assistant → **Talk to Assistant** (top right) → speak into your mic.

**Option B — Real phone call**
Dial the Vapi number from your cell. Say: *"Hi, my kitchen sink is clogged. Can I get someone out?"*

**Expected flow:**
1. Agent asks a clarifying question.
2. Agent calls `check_availability` → hits `POST /vapi/server` on our backend → we route to `handleCheckAvailability` → Google Calendar returns open slots → agent proposes 2–3 of them.
3. You pick one. Agent collects name/phone/address.
4. Agent calls `book_appointment` → real Google Calendar event created + Booking row in Postgres.
5. Call ends. Vapi POSTs `end-of-call-report` to `/vapi/server` → we save the Call row.
6. Booking notification email fires to `EMAIL_TO` inbox.
7. The call appears on the RingHand dashboard within 30 seconds.

## Debugging

- **401 bad_signature** — `VAPI_WEBHOOK_SECRET` in `.env` doesn't match what you saved in Vapi → Advanced → Server Secret. Restart backend after editing.
- **Agent hallucinates slots instead of calling the tool** — the tool isn't attached to the assistant. Go back to Functions/Tools tab and confirm all 5 are listed.
- **Tool call returns tenant_not_found** — the Vapi number isn't in the DB. Re-run the SQL in step 4.
- **ngrok URL changed** — update it in Vapi → Advanced → Server URL.
- **`Model does not support tool calling`** — switch model to GPT-4o-mini or GPT-4o (some cheap models don't support tools).

## Why this works with a single Server URL

Vapi sends every event to your Server URL wrapped in a `{ message: { type: '...' } }` envelope. Our `/vapi/server` route in `backend/src/routes/vapi.ts` switches on `message.type`:

| Vapi event | What we do |
|---|---|
| `function-call` or `tool-calls` | Dispatch to the matching handler in `services/voiceHandlers.ts`, return the result |
| `end-of-call-report` | Upsert the `Call` row, fire booking notification |
| `status-update` / `transcript` / `hang` | Ack (no action needed) |
| `assistant-request` | Ack — use the assistant attached to the number |

This is why you only configure ONE URL and don't wire per-tool endpoints.
