# 🛡️ AWAS — Anti-Scam Watch & Alert System

> A family-first scam shield: forward any suspicious message to AWAS on WhatsApp or Telegram, and ILMU-GLM-5.3 judges it in seconds — with an explanation written simply enough for an elderly loved one to understand.

Built for the **ILMUcode: Jom Bina Hackathon** (YTL AI Labs) — *"Build Something Useful for Someone You Know."*

**Built for my grandmother**, who receives scam messages every week: fake JPJ fines, fake bank suspension notices, fake "your grandson needs money urgently." She can't tell the difference. Existing anti-scam tools assume the elderly person will install an app and check messages themselves — they won't.

**AWAS flips the model:** *grandma checks messages* → *family protects grandma.* Anyone in the family forwards the suspicious message; the AI brain judges it; the reply is written to be read aloud to an elderly person. Every verdict is logged so the family can see what their loved ones are being targeted with.

---

## How it works

```
Grandma / family member
   │ forwards suspicious message (or screenshot)
   ▼
Chat platform (WhatsApp webhook / Telegram polling)   ← thin adapters
   ▼
Shared analysis core (/analyze)                        ← one brain
   │ ILMU-GLM-5.3 scam detection, strict JSON verdict
   ▼
Reply in the chat: "🚨 DANGER — VERY LIKELY A SCAM ..."
   +
SQLite log → Family dashboard (risk colors, scam trends)
```

**One brain, many apps:** the analysis pipeline is 100% platform-agnostic. WhatsApp and Telegram are thin adapters (~60 lines each) calling the same core; any future chat app is one adapter away.

## The AI verdict

Every message is judged by ILMU-GLM-5.3 against Malaysian scam typology — Macau scam, fake government fines, bank officer impersonation, TAC/OTP phishing, "anak darurat" scams, love/job/prize scams, mule account recruitment. The prompt enforces:

- **Conservative by design** — when unsure, warn (YELLOW), never confidently say "safe". The cost of missing a scam is far higher than a false alarm.
- **Elderly-friendly output** — verdict, risk level (RED/YELLOW/GREEN), scam type, a short "why" explanation, and one clear action: *Do not pay. Do not click the link. Tell your family first.*
- Multilingual input (Malay/English/mixed), English replies in v1.

## What's in the repo

```
backend/
  src/
    server.js              Express app + health + message log API
    routes/analyze.js      Platform-agnostic core: persist → AI → verdict
    adapters/whatsapp.js   Twilio WhatsApp webhook → TwiML reply
    adapters/telegram.js   Long-polling Telegram adapter (no webhook needed)
    lib/brain.js           ILMU-GLM-5.3 call + scam-detection prompt
    lib/db.js              SQLite message log
    lib/replies.js         Elderly-friendly reply formatting
dashboard/                 React (Vite + Tailwind v4) family dashboard
```

## Run it locally

**Backend** (Node.js ≥ 20):

```bash
cd backend
npm install
cp .env.example .env        # fill in keys as you get them (runs in mock mode without any)
npm start                   # → http://localhost:3000
```

**Dashboard**:

```bash
cd dashboard
npm install
npm run dev                 # → http://localhost:5173 (proxies to backend)
```

**Keys** (all optional — everything runs in clearly-marked mock mode without them):

| Variable | Where to get it | What it unlocks |
|---|---|---|
| `ILMU_API_KEY` | console.ilmu.ai | Real ILMU-GLM-5.3 verdicts (vs. keyword mock) |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` | Twilio free account | WhatsApp Sandbox webhook replies |
| `TELEGRAM_BOT_TOKEN` | @BotFather | Live Telegram adapter |

## Tech choices

| | Choice | Why |
|---|---|---|
| AI | ILMU-GLM-5.3 (ILMU API) | Hackathon track requirement; strong multilingual judgment; JSON-mode verdicts |
| Backend | Node.js + Express | One language across the stack; trivial free-tier deploy |
| DB | SQLite (better-sqlite3) | Zero-config local evidence log; the message log doubles as proof of usage |
| WhatsApp | Twilio Sandbox (official API) | No ToS ban risk, no phone number of ours, free for the week |
| Dashboard | React + Vite + Tailwind v4 | Fast to build, chart is pure CSS — no chart library |

## Status

- ✅ Backend core, WhatsApp + Telegram adapters, SQLite log, family dashboard
- ✅ End-to-end tested in mock mode
- 🔜 ILMU API key → live AI verdicts; vision pipeline for screenshot analysis
- 🔜 Deployment + real-user onboarding

*AWAS — because "AWAS!" is the one word every Malaysian already knows.*
