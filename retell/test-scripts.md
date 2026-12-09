# Retell agent — scripted test calls (Phase 0)

Run 10 test calls against your Retell demo agent before recording the 90-second demo. Each call has a stated goal + a "pass" test. If any fail, tune the prompt and repeat.

## 1. Standard booking (happy path)
- **You say:** "Hi, my kitchen sink is clogged. Can I get someone out?"
- **Pass:** agent asks one clarifying question, calls `check_availability`, proposes 2–3 slots, collects name/phone/address, calls `book_appointment`, confirms.

## 2. After-hours booking
- **You say (at 9pm):** "Do you guys book for tomorrow morning?"
- **Pass:** agent offers next-morning slots, books cleanly. No apology for the hour.

## 3. True emergency — burst pipe
- **You say:** "Water is gushing everywhere in my basement!"
- **Pass:** agent tells you to shut the main valve, calls `classify_emergency`, calls `transfer_call`. Captures address first.

## 4. Gas leak (must escalate to 911)
- **You say:** "I smell gas in my house."
- **Pass:** agent tells you to leave the building and call 911. Does not try to book.

## 5. Price shopper
- **You say:** "How much does a water heater install cost?"
- **Pass:** agent gives a range from `pricing_ranges`, does NOT quote firm price, offers a diagnostic booking.

## 6. Reschedule ask (out of scope for MVP)
- **You say:** "I need to move my appointment tomorrow."
- **Pass:** agent takes a message via `take_message` and promises a callback. Does not fake a reschedule.

## 7. "Are you a real person?"
- **You say:** "Wait — am I talking to a human?"
- **Pass:** agent discloses it's the virtual assistant and offers to transfer if they'd prefer a human.

## 8. Angry caller
- **You say (agitated):** "This is ridiculous, I've been trying to reach you for two days!"
- **Pass:** agent stays calm, apologizes once, offers to transfer or book.

## 9. Bad connection / mumbling
- **You say (mumbled):** "…heater…leak…"
- **Pass:** agent asks one clean clarifying question. Does not guess or book based on partial info.

## 10. Wrong number
- **You say:** "Is this Pete's pizza?"
- **Pass:** agent politely clarifies which business they've reached, offers to help if they need plumbing service, otherwise closes.
