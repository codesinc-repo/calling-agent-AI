# RingHand — dashboard

Next.js 15 (App Router) + Tailwind. Contractor dashboard. Fetches live data from the backend at `NEXT_PUBLIC_API_URL`.

## First run

**Prereq:** backend running at http://localhost:3001 with seeded data. See [../backend/README.md](../backend/README.md).

```bash
cd dashboard
cp .env.local.example .env.local   # already contains the dev defaults
npm install
npm run dev
```

Open http://localhost:3000. If the backend is reachable and seeded you'll see Rapid Rooter Plumbing with 4 booked / 1 emergency / 1 transferred / 1 message call. Click any ticket for the transcript modal.

## What connects where

- `lib/api.ts` — typed client for `GET /dashboard/summary`, `/dashboard/calls`, `/dashboard/calls/:id`.
- `app/page.tsx` — client component; polls `/dashboard/summary` every 30s so new calls appear without a refresh.
- `components/CallModal.tsx` — fetches `/dashboard/calls/:id` on open.
- All components take typed props from `lib/api.ts` — no more mock data.

## Env

| Var | Default | What |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | Backend base URL |
| `NEXT_PUBLIC_TENANT_ID` | `demo-tenant-1` | Which tenant to render (dev shortcut; Clerk replaces this in Phase 2) |

## Not yet built (in phase order)

- Calls list page (filter/search by outcome)
- Bookings page (reschedule/cancel, export)
- Agent settings (greeting, hours, services, pricing, emergency rules)
- Phone number screen (AI number + forwarding instructions)
- Billing (plan, usage bar, invoices)
- Onboarding wizard
- Clerk auth (replaces `NEXT_PUBLIC_TENANT_ID`)
