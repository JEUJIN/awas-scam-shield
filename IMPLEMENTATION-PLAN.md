# AWAS — Anti-Scam Watch & Alert System
### Implementation Plan · ILMUcode: Jom Bina Hackathon (YTL AI Labs)

> "AWAS" = Malaysian road-safety warning sign + "Anti-Scam Watch & Alert System".
> Short, memorable, instantly understood by Malaysians. Alternatives kept in the backlog: *Perisai*, *ScamAunty*, *Lindung*.

---

## 0. Judging Rubric (OFFICIAL — final, from T&Cs section 10)

| Criterion | Weight | What it means | AWAS status / strategy |
|---|---|---|---|
| **Working product** | **40%** | It runs and does what it claims | Pipeline fully built & tested in mock mode (23/23 suite); goes fully live the moment the ILMU key drops in. Everything demoed must *actually work* — no vaporware features |
| **Real-world usefulness** | **30%** | A **real user actually used it** | Grandma is the user. Onboarding is scheduled Day 6; proof = her real forwarded messages in the log, admin stats, screenshots. **70% of the total score is this criterion + working product** — it outranks everything else |
| **Creativity** | **20%** | Original problem & solution | Family-loop inversion (family protects grandma, not self-checking), three-layer verdict engine (government-list evidence + patterns + LLM), one-brain-many-platforms architecture |
| **Demo & presentation** | **10%** | Clear demo video (+ live demo for finalists) | 2-min screen recording scheduled Day 7: real scam → forward → verdict with evidence → dashboard. Explicitly deprioritized vs. the top two |

**Strategic rule derived from the rubric: 70% of the score is "it works" + "a real person used it."** Therefore the priority order for all remaining work is: (1) make the brain live with the API key, (2) get grandma genuinely using it and capture proof, (3) deploy reliability, (4) only then polish the video. No new features past the freeze — polish slides only in the last 10%.

---


## 1. Problem Statement

Elderly Malaysians (like my grandmother) receive scam messages daily across WhatsApp — fake JPJ fines, fake bank suspension notices, fake "your son is in trouble" messages. They cannot reliably distinguish scam from real, and existing tools require the elderly person themselves to install and check an app — which they won't do.

**The hidden gap — family presence is not protection.** Family visits are occasional; scams arrive daily, into a phone that sits alone most of the week. And even when family *is* present, modern scams are engineered to fool anyone — detection by a relative's hunch is unreliable, so verification must be authoritative. The unsupervised hours and the uncertain moments are precisely where protection is missing.

**Product thesis:** Flip the model from *"grandma checks messages"* to *"family protects grandma."* Anyone in the family forwards a suspicious message or screenshot to a WhatsApp bot and gets a verdict in seconds — with an explanation written simply enough to be read aloud to an elderly person. Every verdict is logged so the family can see the scam patterns targeting their loved ones. AWAS covers the unsupervised hours (self-service forwarding when family is away) and the uncertain moments (authoritative verification even when family is present).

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

## 2b. Decision Architecture — the three-layer brain (final, locked)

The verdict engine is three layers merged conservatively. Each layer has a *different power level*:

### Layer 1 — Known-Threat Lookup (override power)

**Data sources — what we use, and how recognized it is:**

| Source | What it contains | Recognition | Access method | Our integration |
|---|---|---|---|---|
| **SC Investor Alert List** (Securities Commission Malaysia) | ~1,950+ unauthorized investment entities, clone firms, scam websites/URLs | Official Malaysian government regulator | SC's own page is HTML-only (no official file/API) — but **OpenSanctions** (opensanctions.org, a widely used open-data aggregator used by compliance teams worldwide) mirrors it as dataset `my_investor_alert_list`, **updated daily** | **PRIMARY.** One-time bulk download of `targets.simple.csv` (~460 KB, fields: name, website URLs, year added, remarks) → seeded into our SQLite `threats` table; source + download date cited in README. Optional refresh script re-downloads (best-effort, never required at runtime) |
| **BNM Financial Consumer Alert List** (Bank Negara Malaysia) | Unlicensed banks/fintech/suspicious schemes | Official Malaysian central bank | HTML page only, no file/API | **SECONDARY.** Manual one-time capture of entity names/URLs into the same `threats` table, cited with date |
| **Semak Mule** (PDRM/NSRC) | Reported mule bank accounts & phone numbers | Official police-linked service | Lookup portal only — no API, no download | **BEST-EFFORT.** No reliable bulk source; we seed with a handful of publicly reported examples during build week and document the limitation honestly. Post-hackathon: request official access |

**How the integration works (downloaded snapshot, not live dependency):**
- New SQLite table: `threats(id, type, value, source, source_url, date_added)` where `type` ∈ `url | domain | entity | phone | bank_account`, indexed on `value` for <50ms lookups.
- One-time seeding script `backend/scripts/seed-threats.js`: reads the downloaded CSV → normalizes (lowercase domains, strip `www.`, extract hostnames from SC's URL lists) → inserts with `source='SC Investor Alert List via OpenSanctions'` + date.
- Lookup at analysis time: extract identifiers from the message → exact-match against the table.
- **A hit → instant RED with cited evidence** ("this website appears on the SC Investor Alert List, added 2026"). **A miss → contributes nothing** (fresh scam accounts aren't reported yet).
- Live scraping / API refresh is a bonus, never a runtime dependency — the snapshot works offline, which also makes the demo bulletproof.

### Layer 2 — Pattern Detectors (escalation/veto power)

**What it is:** our own hand-written rules — no external dataset needed (no public labeled corpus of Malaysian scam message text exists; building one is out of scope this week). This layer is *code, not data*.

**How it's implemented:**
- Each regex rule becomes an **evidence signal**: `{ id, strength: 'strong'|'weak', reason }` — e.g. `{ id: 'otp-request', strength: 'strong', reason: 'asks for TAC/OTP code' }`.
- Strong signals: TAC/OTP request, transfer/payment request, payment link, account-number request. Weak signals: urgency words, prize words, URL presence, bank-name mentions, authority names.
- **Power: escalation only.** 2+ strong → escalate one level (SAFE→YELLOW, YELLOW→RED); 1 strong → floor at YELLOW. **Cannot produce SAFE.**
- Its reasons are displayed in the reply and dashboard ("⚠️ asks for TAC · ⚠️ urgency") — explainable evidence, not just a score.
- Maintained in `backend/src/lib/signals.js`; validated by the existing 23-message suite.

### Layer 3 — ILMU-GLM-5.3 (the brain, the decider)

**What it is:** the ILMU API (hackathon-track requirement, Malaysia's sovereign LLM, model `ilmu-glm-5.3`) — accessed via **official HTTPS API**, not any dataset. No training, no fine-tuning: the Malaysian scam knowledge lives in a curated **system prompt** (~600 tokens) covering macau scam, fake fines, bank impersonation, TAC phishing, "anak darurat", love/job/prize scams, mule recruitment.

**How it's integrated:**
- OpenAI-compatible `POST {ILMU_API_URL}/chat/completions` with `Authorization: Bearer ILMU_API_KEY` (key in `.env`, never committed).
- `response_format: json_object` → strict JSON verdict `{ verdict, risk_level, scam_type, confidence, explanation, advice }`.
- Vision variant: forwarded screenshots are sent as base64 `image_url` content parts in the same request.
- **Power: the ONLY path to SAFE.** L1/L2 may escalate its proposal upward, never downgrade.
- Cost/latency: ~800–1,000 tokens per text check (~1% of the 700M budget per ~1,000 checks… i.e. negligible), typically 1–3s — acceptable because most users only forward genuinely suspicious messages.
- Fallback: if the API errors or the key is absent → **warning mode**: verdict capped at YELLOW/UNCLEAR, clearly labeled `[MOCK]`, never GREEN. The product degrades safely instead of lying.

**Power: the brain and final decider** — handles novel wording, mixed BM/English, tone, and context that lists and regex cannot.

### Merge logic (order of operations)
```
1. Layer 1 hit on any identifier            → RED (cited evidence), done.
2. Run Layer 3 (AI) → proposed verdict.
3. Apply Layer 2 escalation:
   - 2+ strong signals  → escalate one level (SAFE→YELLOW, YELLOW→RED)
   - 1 strong signal    → floor at YELLOW
   - clean              → proposal stands
4. GREEN only if: AI said SAFE AND zero L1 hits AND zero L2 signals.
5. Mock mode (no key): layers 1–2 still run; verdicts capped at YELLOW;
   clearly labeled [MOCK].
```

### Non-negotiable invariants (the safety contract)
1. **AI is the only path to SAFE** — no rule, list, or pattern can clear a message.
2. **Layers only escalate upward** — evidence can never push toward danger-free.
3. **When unsure → YELLOW** + "check with family" advice.
4. **Conservative under uncertainty** — the cost of missing a scam is far higher than a false alarm.
5. **Evidence is always displayed** — the reply shows *why*, not just the verdict.
6. **Local snapshot, no live dependencies** for Layer 1 data.
7. **Mock mode never certifies safety** — degrades to warning mode, never blocks the product.

### Why this architecture
- Works *today* without the API key (L1+L2 catch the known top-13 scam patterns — the 23-message suite proves it).
- Becomes fully intelligent the moment the key drops in — zero code changes.
- Verifiable government evidence + explainable signals + frontier AI = the strongest architecture story for judges.
- Keeps API token usage low on obvious scams without ever trusting absence-of-evidence as safety.

### Explicitly rejected alternatives
- **Training an ML model** — no public labeled Malaysian scam-message corpus exists; out of scope for the week.
- **Weighted arithmetic blending** (e.g. 20/80 L2/L3) — LLM confidence numbers are not calibrated probabilities; a 0.8 "safe" score could outvote real evidence through rounding. Replaced by directional escalation rules.
- **Live government-site scraping as a dependency** — Semak Mule has no official public API; a scraper can break mid-week.
- **Any path to SAFE that doesn't go through the LLM.**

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
| Dataset | **Layer 1 threat lists (snapshot):** SC Investor Alert List + Semak Mule/BNM data captured once and stored in SQLite with source + date cited. No training datasets — Layer 2 patterns are hand-written, Layer 3 needs none | Training/curating a message dataset in 7 days is the wrong move; authority entity lists give verifiable evidence instead |

---

## 4. Build Plan — Day 1 → Day 7 (frontend to backend)

### Day 1 — Foundations (build week starts today)
- Scaffold repo: `backend/` (Express), `dashboard/` (Vite React)
- SQLite schema: `messages(id, platform, sender, content_type, content, verdict, risk_level, scam_type, explanation, created_at)`
- Twilio free account → WhatsApp Sandbox setup (no card needed): get the sandbox number + join code, configure the sandbox webhook URL (use a temporary tunnel like ngrok while developing locally)
- Get ILMU API key; write minimal `/analyze` endpoint: text in → ILMU call → verdict JSON out; test with curl using real scam messages grandma received

### Day 2 — The brain (most important day)
- Prompt engineering: system prompt covering Malaysian scam typology; output as strict JSON; elderly-friendly explanation; calibrated risk levels (RED / YELLOW / GREEN); explicit "not sure" handling — never say "safe" confidently
- Screenshot support: vision pipeline (image → ILMU vision → same JSON)
- Build test set of ~20 messages (real scams + real legitimate family messages); measure accuracy; iterate the prompt
- **Layer 1 build (per Decision Architecture 2b):** `threats` table in SQLite + seeding script from SC Investor Alert List / Semak Mule snapshot (source + date cited); identifier extractor (URLs, bank account numbers, phone numbers); merge function implementing the escalation logic (L1 override → L3 proposal → L2 escalation; AI is the only path to SAFE)
- Restructure Layer 2 mock rules into evidence signals with reasons; re-run the 23-message suite to confirm no regression; add list-hit test cases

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

## 4b. What the builder must provide (credentials checklist)

Everything below goes into `backend/.env` (gitignored, never committed). The bots work WITHOUT any of these (mock mode); each one unlocks a live capability.

| # | Credential | How to get it | Cost | Unlocks |
|---|---|---|---|---|
| 1 | `ILMU_API_KEY` | console.ilmu.ai → API keys → create/copy | RM0 (hackathon credit) | Layer 3 real verdicts + screenshot vision; genuine messages get GREEN; accuracy panel re-validates 25-case suite with the real brain |
| 2 | `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` | twilio.com → free signup (no card) → Console dashboard → "Account Info" section | RM0 | Live WhatsApp bot via Sandbox: Console → Messaging → Try it out → Send a WhatsApp message → copy SID + Auth Token; the sandbox number + `join <code>` appears there |
| 3 | `TELEGRAM_BOT_TOKEN` | Telegram → message **@BotFather** → `/newbot` → choose a display name (e.g. "AWAS Scam Checker") and username → copy the `123456:ABC-...` token | RM0 | Live Telegram bot (polling adapter starts automatically) |
| 4 | *(during dev only)* ngrok/cloudflared tunnel | `npx ngrok http 3000` → paste the HTTPS URL into Twilio sandbox "When a message comes in" webhook as `https://<tunnel>/webhook/whatsapp` | RM0 | Twilio can reach a locally-running backend (not needed once deployed to Render) |

**After adding any credential:** restart the backend (`npm start` in `backend/`) — the server log tells you what went live. Then test: WhatsApp = send `join <code>` from your phone, forward a scam; Telegram = open your bot, send `/start` then a message; ILMU = run `node tests/run-tests.js` (AI: ilmu-glm-5.3) or hit "Run 25-message test" on the dashboard.

---

## 4c. Layer 2 external-research prompt (copy-paste for another AI)

> Purpose: hand this whole block to another AI to research improvements for AWAS's Layer 2 pattern-detector layer. It contains full context; no other info is needed.

```
I need your help improving the "pattern detector" layer of a scam-message
screening system for elderly Malaysians. Research and recommend concrete
improvements. Do NOT write full production code — recommend patterns,
categories, thresholds, and pitfalls.

=== SYSTEM CONTEXT ===
AWAS is a WhatsApp/Telegram bot protecting elderly Malaysians from scam
messages. A family member forwards a suspicious message; the system
replies with a verdict (RED/YELLOW/GREEN) + simple explanation. The
verdict engine has three layers:

- Layer 1: exact-match lookup of extracted identifiers (URLs, phone
  numbers, bank accounts, entity names) against official Malaysian
  government scam lists (Securities Commission + Central Bank alert
  lists, ~2,500 identifiers). A hit = instant RED with cited evidence.
- Layer 2 (THE LAYER YOU ARE IMPROVING): ~20 hand-written regex rules
  over the message text that produce "evidence signals". Each signal =
  { id, strength: 'strong'|'weak', reason }. Signals NEVER decide SAFE —
  they only escalate the verdict of the AI layer (2+ strong signals
  escalate one level, 1 strong signal floors the verdict at YELLOW).
- Layer 3: an LLM (ILMU-GLM-5.3) that proposes the verdict and is the
  ONLY path to a SAFE verdict.

Malaysian scam landscape to cover (from the National Scam Response
Centre / PDRM / BNM): Macau scam (fake police/officials), fake JPJ/LHDN/
TNB fines & utility disconnection, bank-officer impersonation asking for
TAC/OTP codes, "anak darurat" (fake family emergency needing money),
love scam, part-time job/task scams ("like videos for salary"), parcel/
customs fee scams, prize/lucky draw scams, mule-account recruitment,
crypto/investment "guaranteed return" scams, phishing links to fake
bank/e-wallet login pages (Touch 'n Go, Maybank, CIMB).

=== CURRENT LAYER 2 RULES (regex over lowercase text) ===
STRONG signals:
- otp-request: /\b(tac|otp|kod pengesahan|one[- ]time password|securit(y|as) code)\b/
- transfer-request: /transfer(wang)?\s*(sekarang|ke|now|rm)|hantar wang|kirim duit|send money|wire (money|transfer)/
- payment-demand: /bayar(an)?\s*(segera|sekarang|now|before)|pay (now|immediately|within|before)|deposit (rm|dulu|of)|cukai|fee dulu|modal rm|upfront/
- link-verify: /https?:\/\/|bit\.ly|tinyurl|\.xyz\b|\.online\/|[a-z0-9-]+\.(com|net|info|club)\/(login|verify|secure|bayar|pay)/
- account-details: /nombor akaun|no\.?\s?akaun|account number|kad pengenalan|ic number|mykad/
- suspended-account: /akaun.*(dibekukan|disekat|suspend)|account (has been )?(suspended|frozen|deactivat)/
WEAK signals:
- authority-claim: /pdrm|polis diraja|pegawai (bank|polis)|officer|jpj|lhdn|kastam|tnb|ipd/
- fine-threat: /denda|saman|warrant|tangkap|dirampas|seized|arrest|blacklist/
- urgency: /segera|sekarang juga|before (5|petang|malam)|dalam \d+ (jam|hari)|last chance/
- prize-bait: /menang|hadiah|lucky draw|prize|tahniah|jackpot/
- guaranteed-returns: /guarantee|pulangan|roi|untung (mudah|besar)|earn (rm)?\d+ (a )?(day|week)/
- easy-money: /duit (mudah|cepat)|pinjam(kan)? (akaun|bank)|komisen|mule|kerja sambilan|part[- ]?time job|like video/
- love-scam-opener: /\bdear\b|my (love|dear)|special connection|engineer from|offshore project|widow/
- family-emergency: /dompet hilang|kena ragut|accident.*(bayar|hospital)|tolong.*transfer|stranded/
- crypto-mention: /crypto|bitcoin|usdt|trading platform|forex|binary option/

Constraints:
- Messages arrive in Malay, English, Chinese, or Manglish code-mix.
- Sender text is casual and full of typos (forwarded screenshots often
  OCR-noisy).
- Layer 2 can only ESCALATE, never clear a message as safe — so false
  NEGATIVES are its worst failure mode; moderate false POSITIVES are
  acceptable (the AI layer can still call a message safe if Layer 2 has
  ≤1 strong signal).
- No model training. Regex/keyword/heuristic only. Lightweight enough to
  run in a free-tier Node.js process.

=== QUESTIONS FOR YOU ===
1. Which MISSING scam patterns or scam-phrase variants (Malay/Manglish/
   Chinese-influenced) should be added rules for? Give the actual phrases
   scammers use in Malaysia for each category above, including ones that
   slip past my regexes (e.g. Malay urgency phrases I don't cover,
   common bank/e-wallet names, QR-code mentions, "WhatsApp official"
   impersonation, government-app mentions like MyGov/JPJeBid fake apps).
2. Which of my regexes are too loose (will false-positive on genuine
   messages like real bank notifications, real delivery notices, family
   chats about money) and how should I tighten them?
3. Should the strong/weak split be rebalanced? Which signals deserve
   promotion or demotion, and why?
4. Are there structural techniques worth adding that stay regex-only:
   e.g. scoring multiple keyword hits per category, negation handling
   ("jangan bayar" in advice vs demand context), message-length priors,
   ALL-CAPS shouting, emoji patterns (gift/rocket/money emojis), phone
   number density, link-density heuristics?
5. What known weaknesses of regex-based scam detection should we
   document honestly in the README (e.g. zero-day scam scripts, encoded
   links, image-only scams) and how does our three-layer design already
   mitigate them?
Output: a prioritized list of concrete recommendations (highest impact
first), each with: the rule/phrase to add or change, why it matters,
and any evidence from Malaysian scam-report trends you know of.
```

---

## 5. On the "bots for every chat app, one shared brain" idea — verdict

**Correct instinct, one correction:** it is the right *architecture* but the wrong *execution order* to build all integrations in week one. So we build the abstraction, not the integrations: one `/analyze` core + thin adapters. WhatsApp ships (real usage by grandma), Telegram ships as cheap proof-of-platform (Day 5), and the README/pitch shows how Messenger / Instagram / Signal would each be one adapter away. Judges see a platform; we didn't spend the week on plumbing.

---

## 5b. UI Redesign — Family view vs Admin view (audience split)

**Product insight (user's own):** the dashboard currently mixes two audiences. The "Try it yourself" panel and "Detection accuracy" runner are *judge-demo artifacts*, not user features. The real product serves:
1. **Grandma** — never opens the website; her only interface is WhatsApp/Telegram
2. **Family members** — open the site occasionally to *check on grandma*: is she being targeted? what scams are hitting the family?

**New structure — two faces, one site:**

```
/            → FAMILY VIEW (default, calm, grandma-friendly)
                  - Hero: "Grandma is protected 🛡️" status
                  - This-week summary in plain words ("2 scams blocked this week")
                  - Recent messages WITH FULL CONTENT (family must see exactly
                    what was sent to grandma — flagged scams show verdict emoji,
                    the original message text, short explanation, date;
                    keep full stats visible: checks count, scams caught,
                    scams-per-day)
                  - One-gesture how-to card (forward → AWAS on WhatsApp/Telegram)
                  - Language option: added later (BM-first planned)
/admin       → OWNER + JUDGES (technical)
                  - Login (password from .env) wraps everything
                  - Usage stats (users, attempts by channel, scams/day)
                  - Try-it-yourself panel (moved here)
                  - Detection accuracy runner (moved here, 33-case suite)
```

**Design principles for the family view:**
- Huge text, minimal jargon — "2 scams blocked this week" not "verdict distribution"
- Traffic-light language everywhere: 🟢 Safe / 🟡 Be careful / 🔴 Danger
- Reassuring tone — the #1 emotion is "your family is protected", not alarm
- WhatsApp-first instruction card; high contrast; few items per screen
- Family sees message CONTENT + STATS (explicit user decision) — transparency about what was sent to grandma is the point of the dashboard
- Demo panels (Try/accuracy) live in /admin only; family view stays clean

**Post-hackathon language roadmap:** BM-first with English secondary (language toggle), then more languages.

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Twilio sandbox quirks ("Sandbox" prefix, join-code friction, 24h session rule) | All confirmed non-blockers for a hackathon demo; onboarding day handles the join code for grandma; post-hackathon upgrade path = Meta Cloud API free tier |
| Local dev webhooks not reachable | Use ngrok/cloudflared tunnel during Days 1–5; deploy to Render on Day 6 for production URL |
| False "safe" verdict on a real scam | Safety contract (section 2b): AI is the only path to SAFE; Layers 1–2 only escalate; when unsure → YELLOW + "check with family first" |
| Grandma won't adopt it | Onboarding scheduled Day 6 with buffer; family-loop design means any family member can forward on her behalf (usage proof still counts) |
| Sandbox breaks mid-week | Fallback: `whatsapp-web.js` on a spare number — demo-only, never the primary route |
| **Budget** | **RM0 total:** Twilio free account + sandbox (no card), SQLite, Render/Vercel free tiers, ILMU API usage covered by free ILMUcode hackathon access. No phone number of ours is ever used or at risk |
