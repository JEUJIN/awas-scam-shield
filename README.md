# 🛡️ AWAS — Anti-Scam Watch & Alert System

> A family-first scam shield: forward any suspicious message to AWAS, and ILMU-GLM-5.3 judges it in seconds — with a warm, simple explanation written for elderly readers. When something dangerous is flagged, **the whole family gets alerted**, not just the person who checked.

Built for the **ILMUcode: Jom Bina Hackathon** (YTL AI Labs) — *"Build Something Useful for Someone You Know."*

**Built for my grandmother**, who receives scam messages every week: fake JPJ fines, fake bank suspension notices, fake "your grandson needs money urgently." She can't tell the difference. Existing anti-scam tools assume the elderly person will install an app and check messages themselves — they won't.

**And here's the harder truth:** family presence doesn't solve it either. Family visits are occasional — scams arrive daily, into a phone that sits alone for most of the week. Even when family *is* beside her, modern scams are engineered to fool anyone — a cloned bank SMS or a polished job offer can deceive a 30-year-old as easily as a 70-year-old. Detection can't rely on a relative's hunch, and protection can't rely on a relative's presence.

**AWAS flips the model:** *grandma checks messages* → *family protects grandma.* Anyone in the family forwards the suspicious message; the AI brain judges it; the reply is written to be read aloud to an elderly person; and when it's dangerous, the family group gets alerted instantly so someone can call grandma before any money moves. When family is present, AWAS becomes their authority — verifying suspicions with government-list evidence no hunch can match. When they're not — the dangerous hours — AWAS stands guard alone.

**🌐 Live product:** https://awas-scam-shield.vercel.app

---

## ✨ Features

### Three-layer verdict engine (explainable by design)
| Layer | Role | Power |
|---|---|---|
| **1. Known-threat lookup** | Extracts URLs, phone numbers, bank accounts & entity names from the message and exact-matches them against **2,564 official Malaysian identifiers** (SC Investor Alert List + BNM Consumer Alert List, via OpenSanctions) | **Override** — a hit is instant RED with cited evidence ("Financial.org is on the SC Investor Alert List") |
| **2. Pattern detectors** | 24 evidence signals (TAC/OTP requests, payment urgency, spoofed domains, APK sideloads, "safe account" ploys, aid-claim baits…) with human-readable reasons | **Escalation only** — pushes verdicts up, never down |
| **3. ILMU-GLM-5.3** | The brain — judges context, tone, and novel wording (mixed BM/English, "anak darurat", love scams…) | **The ONLY path to SAFE** |

Merge order: L1 override → L3 proposal → L2 escalation. **AI is the only path to SAFE**; when unsure the verdict is YELLOW with "check with your family" advice; without the API key the system degrades to warning mode (never permissive). Every reply displays its evidence.

### Family alerts (the family-loop)
- Add the AWAS bot to your **family Telegram group** and type `/register` — you get a **family code** (e.g. `FAM-7K2X`)
- Family members type `/link FAM-7K2X` in their **private chat** with the bot
- From then on, any **RED verdict** checked by a linked member — from their private chat, the group, or WhatsApp capture — **broadcasts a 🚨 alert to the family group** so someone can warn the elders immediately
- Families are fully isolated by their codes: your alerts never cross into another family's group (and vice versa). `/unlink` stops alerts anytime.

### Multilingual (BM / EN / CN)
- One language toggle on the website switches the **entire product**: every page section, and every bot reply (verdicts, explanations, alerts) — language follows the family, not the message
- The AI is instructed to write its explanation and advice in the selected language, never mixing

### Family dashboard
- Live-updating stats and full message history (latest entries, contained scrollable panel)
- Every checked message shown **with its full content, verdict, explanation and advice** — the family sees exactly what was sent to grandma
- Password-protected **admin page**: bot users, checks per channel, scams per day, live test runner

### Channels
- **Telegram** — fully live (private checks, group alerts, screenshots via vision pipeline)
- **WhatsApp** — message checking is live: every forwarded message is analyzed by the same AI and appears on the family dashboard. Fully automated chat replies are part of our production WhatsApp rollout
- **Website checker** — paste any suspicious message, get a verdict, no bot needed

---

## 🏗️ Architecture

```
Grandma / family member
   │ forwards suspicious message (or screenshot)
   ▼
Chat platform (WhatsApp webhook/cron capture · Telegram webhook/polling)  ← thin adapters
   ▼
Platform-agnostic analysis core (/analyze)                                 ← one brain
   │  Layer 1 lookup → Layer 3 ILMU-GLM-5.3 proposal → Layer 2 escalation
   ▼
Reply in the chat  +  🚨 family-group alert on RED  +  SQLite/Postgres log
                                                          ▼
                                            Family dashboard (BM/EN/CN)
```

**One brain, many apps:** the analysis pipeline is 100% platform-agnostic — WhatsApp and Telegram are thin adapters calling the same core. Any future channel is one adapter away.

## 🧰 Tech stack

| | Choice | Why |
|---|---|---|
| AI | ILMU-GLM-5.3 (ILMU API) | Hackathon track requirement; multilingual judgment; JSON-mode verdicts; vision for screenshots |
| Backend | Node.js + Express (serverless on Vercel) | One language across the stack; permanent-free deployment |
| Database | SQLite locally → Neon Postgres in production | Zero-config dev; persistent evidence log in prod |
| WhatsApp | Twilio WhatsApp | Official API, no ban risk |
| Telegram | Bot API (webhook in prod, polling in dev) | Free, unlimited, instant |
| Dashboard | React + Vite + Tailwind v4 | Fast, tiny bundle; chart is pure CSS |
| Threat data | OpenSanctions snapshots of SC + BNM official lists | Recognized open-data aggregator; seeded into SQLite/Postgres with source + date citations |

**Total cost: RM0** — Vercel Hobby + Neon free tier + Telegram bot API + trial Twilio, all permanent-free without a card.

## 🚀 Run it locally

**Backend** (Node.js ≥ 20):
```bash
cd backend
npm install
cp .env.example .env    # fill in keys as you get them (runs in mock mode without any)
npm start               # → http://localhost:3000
```

**Dashboard**:
```bash
cd dashboard
npm install
npm run dev             # → http://localhost:5173 (proxies to the backend)
```

**Seed the threat lists**:
```bash
node scripts/seed-threats.js
```

**Environment variables** (all optional — the product runs in clearly-marked mock mode without them):

| Variable | Unlocks |
|---|---|
| `ILMU_API_KEY`, `ILMU_API_URL`, `ILMU_MODEL` | Real AI verdicts + screenshot vision |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER` | WhatsApp message capture |
| `TELEGRAM_BOT_TOKEN` | Live Telegram bot |
| `DATABASE_URL` | Neon Postgres persistence (else local SQLite) |
| `ADMIN_PASSWORD` | Admin page login |

## 🧪 Testing

`node tests/run-tests.js` — a 33-message suite (13 Malaysian scam categories, genuine family messages, borderline cases, government-list hits). In mock mode it validates the deterministic layers; with the API key it validates the real brain.

## 🗺️ Roadmap

- **WhatsApp production replies** — fully automated chat replies once WhatsApp moves to a production messaging plan (the same brain already serves the channel today)
- **SMS family alerts** — outbound SMS to family members when a RED scam is flagged (ideal for elders without smartphones)
- **Per-family dashboards** — the family-code system extended to the website view
- **More languages** — Tamil and full Chinese variants beyond simplified

## 📜 Honest notes

- The AI layer is deliberately conservative: it can only certify a message *safe* — rules and lists can only *escalate*. False alarms are preferred to missed scams.
- Layer 1 uses exact identifier matching only — no fuzzy claims, because a false "listed" accusation would be worse than a miss.
- The WhatsApp channel currently operates within free-tier messaging constraints; message checking and family alerting work today, automated replies ship with a production plan.
- Pattern knowledge is sourced from publicly documented Malaysian scam advisories (BNM #JanganKenaScam, SC Malaysia, PDRM CCID, MyCERT); implementations are our own and test-validated.

---

*AWAS — because "AWAS!" is the one word every Malaysian already knows.*
