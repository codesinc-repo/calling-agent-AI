# RingHand — Bland.ai setup

Everything to spin up the demo agent on Bland.ai. You already have an account.

## Files in this folder

- **`agent-prompt.md`** — the system prompt. Paste into Bland → your agent → Prompt.
- **`tools.json`** — five tool definitions (check availability, book, classify emergency, transfer, message). Create each in Bland → Tools, then attach to the agent.
- **`README.md`** — you're here.

## Prereqs

1. Backend running: `cd backend && npm run dev` — must respond at `http://localhost:3001/health`.
2. Backend tunneled to the public internet so Bland can reach it. In a new terminal:
   ```bash
   ngrok http 3001
   ```
   Copy the `https://xxxx.ngrok-free.app` URL — that's your `PUBLIC_BASE_URL`.
3. A demo tenant in Postgres. `npm run seed` in `backend/` already does this (creates `demo-tenant-1` / Rapid Rooter Plumbing).

## Step-by-step in the Bland dashboard

### 1. Get your API key (30 sec)

Bland dashboard → **Settings** → **API Key** → copy. Add to `backend/.env`:
```
BLAND_API_KEY=your_key_here
```

### 2. Buy a phone number (~2 min)

Bland dashboard → **Phone numbers** → **Buy inbound number** → pick a US area code (Austin 512 area matches the demo tenant).

Copy the number — it looks like `+15125551234`. Update the demo tenant with it:

```sql
update "Tenant"
  set "aiNumber" = '+15125551234'
  where id = 'demo-tenant-1';
```

Run that in Neon's SQL Editor.

### 3. Create the agent (~3 min)

Bland dashboard → **Agents** → **Create Agent** →
- **Name:** RingHand — Rapid Rooter Plumbing
- **Voice:** pick any friendly US voice
- **Prompt:** paste the entire contents of `agent-prompt.md`. Replace the `{{placeholders}}` with real values:
  - `{{business_name}}` → `Rapid Rooter Plumbing`
  - `{{trade}}` → `plumbing`
  - `{{service_area}}` → `Austin, TX`
  - `{{hours}}` → `Mon–Fri 7am–6pm, Sat 8am–2pm`
  - `{{services}}` → `drain cleaning, water heater install/repair, leak detection, sewer camera`
  - `{{pricing_ranges}}` → `drain clear $150–350; water heater $1,200–2,800; leak repair $200–600`
  - `{{booking_rules}}` → `1-hour slots between 8am and 5pm on weekdays`
- **First sentence / Initial message:** `Thanks for calling Rapid Rooter Plumbing. This is the virtual assistant — the call may be recorded. How can I help?`
- **Model:** pick anything with function calling (GPT-4o-mini works great).

Save. Copy the **agent ID**.

### 4. Create the 5 tools (~5 min)

Bland dashboard → **Tools** → **Create Tool** — do this five times, once per entry in `tools.json`.

For each tool, replace `{PUBLIC_BASE_URL}` with your ngrok URL from prereqs step 2. Example for `check_availability`:

- **Name:** `check_availability`
- **Description:** copy from tools.json
- **URL:** `https://xxxx.ngrok-free.app/voice/check-availability`
- **Method:** POST
- **Headers:** `Content-Type: application/json`
- **Body:** paste the `body` object from tools.json
- **Input schema:** paste the `input_schema` from tools.json
- **Response data:** paste the `response_data` from tools.json

Copy the tool ID after saving. Repeat for the other 4.

### 5. Attach tools to the agent

Back on your agent → **Tools** → add all 5 by ID → save.

### 6. Wire the phone number to the agent

Bland dashboard → **Phone numbers** → click your number → **Inbound agent** → select your RingHand agent → save.

### 7. Set the call-completed webhook (~1 min)

Bland dashboard → **Settings** → **Webhooks** → **Call Completed** →
- URL: `https://xxxx.ngrok-free.app/webhooks/voice/bland`
- Generate a signing secret, copy it, add to `backend/.env`:
  ```
  BLAND_WEBHOOK_SECRET=paste_the_signing_secret
  ```

Restart the backend so it picks up the new env var.

### 8. Test it (~1 min)

- **Browser test** — in Bland, open your agent and click **Test Call** (top right). Speak to the agent.
- **Real call** — dial your Bland number from any phone. Say: *"Hi, my kitchen sink is clogged. Can I get someone out?"*

Expected:
1. Agent proposes 2–3 slots (from `check_availability` hitting our backend + Google Calendar).
2. You pick one. Agent collects name/phone/address.
3. Agent calls `book_appointment` → real Google Calendar event created + row in Postgres.
4. Booking notification email lands in `EMAIL_TO` (~5 sec after call ends).
5. Call appears on the RingHand dashboard within 30 seconds.

## Run the 10 scripted test calls

Once the happy path works, walk through the 10 scenarios in the old `retell/test-scripts.md` — they're all platform-agnostic. Tune the agent prompt for any that fail.

## Troubleshooting

- **Tool call returns 401** — ngrok URL changed; update it in every tool.
- **Agent doesn't know the business** — you forgot to fill in the `{{placeholders}}` in the prompt.
- **Booking created but no email** — check `EMAIL_USER` + `EMAIL_APP_PASSWORD` in `.env`, then click **Test my agent → Send test notification** on the dashboard.
- **Webhook rejected as bad_signature** — either `BLAND_WEBHOOK_SECRET` doesn't match Bland's Settings → Webhooks value, or Bland is sending the signature in a different header. Check backend logs.
- **Agent hangs after tool call** — the tool response schema didn't match `response_data` mapping. Double-check the JSONPath in the tool config.
