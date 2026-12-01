# AWAS — Anti-Scam Watch & Alert System
### Implementation Plan · ILMUcode: Jom Bina Hackathon (YTL AI Labs)

> "AWAS" = Malaysian road-safety warning sign + "Anti-Scam Watch & Alert System".
> Short, memorable, instantly understood by Malaysians. Alternatives kept in the backlog: *Perisai*, *ScamAunty*, *Lindung*.

---

## 1. Problem Statement

Elderly Malaysians (like my grandmother) receive scam messages daily across WhatsApp — fake JPJ fines, fake bank suspension notices, fake "your son is in trouble" messages. They cannot reliably distinguish scam from real, and existing tools require the elderly person themselves to install and check an app — which they won't do.

**Product thesis:** Flip the model from *"grandma checks messages"* to *"family protects grandma."* Anyone in the family forwards a suspicious message or screenshot to a WhatsApp bot and gets a verdict in seconds — with an explanation written in simple Malay that can be read aloud to an elderly person. Every verdict is logged so the family can see the scam patterns targeting their loved ones.

**Hackathon fit:**
- Real user (my grandmother) ✓
- Real, painful, timely problem (RM billions lost yearly in Malaysia) ✓
- Proof of usage = the message log itself ✓
- ILMU-GLM-5.3 as the brain (compulsory track requirement) ✓

---

## 2. Solution Architecture (explained simply)

```
[Grandma / family member]
   │ forwards suspicious message or screenshot via WhatsApp
   ▼
[WhatsApp provider — Twilio Sandbox / Meta Cloud API]
   │ webhook: POST /webhook/whatsapp
   ▼
[Backend API — Node.js + Express]   ← thin "adapter" layer per chat platform
   │ 1. normalize message (text or image) into a platform-agnostic format
   │ 2. save raw message to database
   │ 3. call the AI brain
   ▼
[ILMU AI — ILMU-GLM-5.3 API]        ← THE PRODUCT (vision + analysis)
   │ returns JSON: { verdict, risk_level, scam_type, elderly_explanation, advice }
   ▼
[Backend]
   │ 4. save verdict to database
   │ 5. format a friendly WhatsApp reply
   ▼
[Family member gets the reply]   +   [Web dashboard reads the database]
```

**Layer-by-layer, in plain words:**

1. **The user's world (WhatsApp):** Grandma or any family member already uses WhatsApp. No new app to install. They just long-press a suspicious message → forward → send to the AWAS number.
2. **The messenger (Twilio/Meta webhook):** A webhook is just a URL that WhatsApp calls automatically whenever a message arrives at the bot's number. It forwards the message content to our server. Pure plumbing.
3. **The adapter (our backend):** Cleans up the incoming message into one standard shape (text or image) no matter which chat app it came from, saves it, and asks the AI brain for a verdict.
4. **The brain (ILMU-GLM-5.3 API):** The actual product. It reads the message (or screenshot, via vision), judges it against Malaysian scam patterns, and returns a structured verdict plus a warm, simple Malay explanation an elderly person can understand.
5. **The memory (database):** Every message and verdict is stored. This powers the family dashboard AND is the hackathon's "proof of usage" evidence.
6. **The window (dashboard):** A simple web page the family (and the judges) can open to see every flagged message, risk levels, and scam trends this week.

**Key design decision (the "platform" idea, done right):** one platform-agnostic core, thin adapters per chat app. The analysis pipeline (`/analyze` endpoint + prompt + database) is 100% shared. Adding Telegram later is a ~50-line adapter that calls the same `/analyze`. In week one we do NOT build three bots — we build one excellent WhatsApp bot plus the abstraction that proves it's a platform.

---

## 3. Tech Stack — what we use for each layer and why

| Layer | Choice | Why |
|---|---|---|
| Backend | **Node.js + Express** | One language everywhere; huge ecosystem; AI-assisted coding (ILMUcode) works great with it; free-tier deploys (Render/Railway) are trivial |
| AI | **ILMU-GLM-5.3 via ILMU API** | Compulsory for the track; vision capability handles screenshots; strongest at the "explain in simple Malay" task |
| Database | **SQLite** (better-sqlite3) locally → **Postgres (Neon/Supabase free tier)** when deployed | 30-minute setup, zero config; stores the evidence log judges want; swap to Postgres only at deploy time |
| WhatsApp | **Twilio WhatsApp Sandbox** (official Cloud API) — **confirmed primary route** | **Zero cost, zero numbers of ours.** The bot runs on Twilio's shared sandbox number (e.g. `+1 415 523 8886`); users send a one-time `join <sandbox-code>` message to it from their existing WhatsApp, then chat freely (text + images). Our personal SIMs are never involved and there is no ban risk (official API). Sandbox works on a free Twilio account without adding a card. Caveats: every tester must send the join code once (30 seconds — we do it for grandma on Day 6), replies carry a "Twilio Sandbox" prefix (fine for a hackathon demo), and the bot only replies to messages (24h session rule — irrelevant for our flow). Post-hackathon upgrade path: Meta Cloud API free tier (1,000 conversations/month) for a branded, production number. **Fallback:** `whatsapp-web.js` on a spare number only if sandbox breaks — demo-only, ban risk |
| Frontend | **Single-page dashboard: React (Vite) + Tailwind CSS** — plain HTML + Chart.js if time runs short | Message log, risk color coding, scam-type chart. No login in v1 |
| Deployment | **Render free tier** (backend) + **Vercel** (dashboard) | Twilio webhooks need a public HTTPS URL |
| Dataset | **None needed — the LLM is the detector.** We seed the system prompt with Malaysian scam typology (macau scam, fake JPJ denda, bank officer impersonation, love scam, e-wallet mule). Test set = ~20 real messages: scams grandma actually received + genuine family messages | Training/curating a dataset in 7 days is a worse use of time than prompt engineering with real local examples |

---

## 4. Build Plan — Day 1 → Day 7 (frontend to backend)

### Day 1 — Foundations (build week starts today)
- Scaffold repo: `backend/` (Express), `dashboard/` (Vite React)
- SQLite schema: `messages(id, platform, sender, content_type, content, verdict, risk_level, scam_type, explanation, created_at)`
- Twilio free account → WhatsApp Sandbox setup (no card needed): get the sandbox number + join code, configure the sandbox webhook URL (use a temporary tunnel like ngrok while developing locally)
- Get ILMU API key; write minimal `/analyze` endpoint: text in → ILMU call → verdict JSON out; test with curl using real scam messages grandma received

### Day 2 — The brain (most important day)
- Prompt engineering: system prompt covering Malaysian scam typology; output as strict JSON; elderly-friendly Malay explanation; calibrated risk levels (RED / YELLOW / GREEN); explicit "not sure" handling — never say "safe" confidently
- Screenshot support: vision pipeline (image → ILMU vision → same JSON)
- Build test set of ~20 messages (real scams + real legitimate family messages); measure accuracy; iterate the prompt

### Day 3 — WhatsApp wiring
- Twilio sandbox webhook → adapter → `/analyze` → formatted reply (verdict emoji + short Malay explanation + "Jangan bayar / jangan klik / bagitahu cucu dulu")
- Handle Twilio message format (`Body` for text, `MediaUrl0` for images — download the image, feed to vision pipeline)
- Handle unknown commands and send a friendly onboarding reply on first contact (explaining what AWAS does, in Malay)
- Test end-to-end from your actual phone: send `join <code>` once, then forward a real scam message

### Day 4 — Dashboard (frontend)
- Message log table (latest first), risk-level color coding, scam-type distribution chart, "verdicts this week" counter
- Doubles as judge-facing evidence of real usage

### Day 5 — Platform abstraction + Telegram proof
- Refactor: shared `/analyze` core + thin `adapters/whatsapp.js` and `adapters/telegram.js`
- Wire Telegram (~20 min of work) — demo it answering with the SAME brain as the live WhatsApp bot. This is the "platform" story for the judges without burning the week on integrations

### Day 6 — Polish + grandma onboarding (critical path!)
- Deploy backend to Render (free tier); point the Twilio sandbox webhook to the production URL; re-test end-to-end
- Onboard grandmother: save Twilio's sandbox number as a contact under a friendly name (e.g. "AWAS - Cucu"); send the pre-typed `join <code>` message once on her phone; teach the one gesture (forward → send to AWAS); do it together 2–3 times
- Capture proof of usage: her real forwarded messages in the log + screenshots

### Day 7 — Submission buffer
- 2-minute demo video (screen recording: grandma's real scam → forward → verdict → dashboard)
- README, live-link check, GitHub commits verified (all commits made 1–7 Dec — hackathon rule)
- Submission: live link + repo + video + one line on who it's for with proof they used it

---

## 5. On the "bots for every chat app, one shared brain" idea — verdict

**Correct instinct, one correction:** it is the right *architecture* but the wrong *execution order* to build all integrations in week one. So we build the abstraction, not the integrations: one `/analyze` core + thin adapters. WhatsApp ships (real usage by grandma), Telegram ships as cheap proof-of-platform (Day 5), and the README/pitch shows how Messenger / Instagram / Signal would each be one adapter away. Judges see a platform; we didn't spend the week on plumbing.

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Twilio sandbox quirks ("Sandbox" prefix, join-code friction, 24h session rule) | All confirmed non-blockers for a hackathon demo; onboarding day handles the join code for grandma; post-hackathon upgrade path = Meta Cloud API free tier |
| Local dev webhooks not reachable | Use ngrok/cloudflared tunnel during Days 1–5; deploy to Render on Day 6 for production URL |
| False "safe" verdict on a real scam | Prompt forces conservative behavior: when unsure → YELLOW + "check with family first" |
| Grandma won't adopt it | Onboarding scheduled Day 6 with buffer; family-loop design means any family member can forward on her behalf (usage proof still counts) |
| Sandbox breaks mid-week | Fallback: `whatsapp-web.js` on a spare number — demo-only, never the primary route |
| **Budget** | **RM0 total:** Twilio free account + sandbox (no card), SQLite, Render/Vercel free tiers, ILMU API usage covered by free ILMUcode hackathon access. No phone number of ours is ever used or at risk |
