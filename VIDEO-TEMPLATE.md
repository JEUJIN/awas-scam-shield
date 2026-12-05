# 🎬 AWAS Demo Video Template — 2:00 (120 seconds) · REV 2

> Submission requirement: live link + repo + this video + proof of usage.
> Everything below is a complete shot-by-shot production guide. Follow it
> top to bottom and the edit assembles itself.
>
> **REV 2 changes:** no dead waiting time in the family-alert demo (direct
> cut with "⏱ seconds later" flash instead of "1 minute later"); Shot 2 is
> now a storyboard of the grandma-home-alone scenario; Shot 6 expanded to
> architecture + market feasibility.

---

## PRODUCTION CHECKLIST (before recording)

| # | Item | Status |
|---|---|---|
| 1 | Backend running or production URL healthy (`/health` shows `ai: ilmu-glm-5.3`) | ☐ |
| 2 | Family group registered (`/register` done, alert fired at least once) | ☐ |
| 3 | History cleared for clean takes: `node scripts/clear-history.js` | ☐ |
| 4 | 3 test messages prepared (copy-paste strings in SCRIPT below) | ☐ |
| 5 | Phone + laptop ready: Telegram logged in, WhatsApp open at bot chat | ☐ |
| 6 | Screen recorder at **1920×1080 or higher**, phone recorder ready | ☐ |
| 7 | Voiceover: quiet room, phone mic 20cm away, read script slowly | ☐ |
| 8 | Language toggle set to **BM or EN** (whichever you narrate in) | ☐ |

**Recording rules:**
- One take per shot; use `node scripts/clear-history.js` between dashboard takes
- Record everything 2× longer than needed — trimming is easy, retakes aren't
- Record Shot 4's pieces SEPARATELY (send message → stop → start again on
  the alert) — the edit stitches them seamlessly, no waiting on camera

---

## TIMELINE OVERVIEW (REV 2)

| Shot | Time | Length | Content |
|---|---|---|---|
| 1 | 0:00–0:15 | 15s | The problem |
| 2 | 0:15–0:30 | 15s | The scenario storyboard (grandma home alone) |
| 3 | 0:30–0:55 | 25s | Live demo 1: forward → verdict |
| 4 | 0:55–1:10 | 15s | Live demo 2: family alert (no waiting) |
| 5 | 1:10–1:25 | 15s | The platform montage |
| 6 | 1:25–1:45 | 20s | Architecture + market feasibility |
| 7 | 1:45–2:00 | 15s | Closing / CTA + silent logo |

---

## SHOT 1 — THE PROBLEM (0:00 – 0:15) · 15s

**Goal:** make the judge feel the threat in the first 10 seconds.

**Visuals (what's on screen):**
1. (0:00–0:06) Your PHONE screen recording: a realistic scam message received
   on WhatsApp — fake JPJ fine or "anak darurat" bank text, full screen.
   Let it sit; maybe scroll slightly so it feels raw.
2. (0:06–0:15) Cut to a dark title card or the scam message with a red
   vignette overlay + these text lines appearing one by one:
   - "RM 3.5 billion lost to scams in Malaysia"*
   - "Elderly citizens are the #1 target"
   - "Existing tools assume THEY will check. They won't."

**Narration (~40 words):**
> "Every week, my grandmother receives messages like this. Fake fines.
> Fake banks. Fake emergencies. Malaysia loses billions to scams every
> year — and the elderly are the number one target. The problem was never
> the tools… it's that those tools assume grandma will use them. She won't."

**On-screen text (burned-in captions):**
- 0:02 — "Every week."
- 0:07 — "RM3.5B+ lost yearly to scams in Malaysia" *(verify number against a
  current public source before burning it in — cite on screen)*
- 0:12 — "She will never install an anti-scam app."

**Editor notes:** somber tone, no music yet. Slight zoom-in on the scam
message (Ken Burns 5%) adds tension.

---

## SHOT 2 — THE SCENARIO: GRANDMA HOME ALONE (0:15 – 0:30) · 15s

**Goal:** the thesis shot — tell the exact story the product solves,
step by step, before any UI appears. Three mini-cards (or one card with
three beats appearing), on white/cream background matching the site.

**Visuals — three beats appearing in sequence:**

```
BEAT 1 (0:15–0:20)
   👵  Grandma is home ALONE.
   An unknown number texts her:
   "Your son is in hospital — send money now."

BEAT 2 (0:20–0:25)
   👵 → 🤖  She doesn't understand it —
   but she FORWARDS it to the AWAS bot.
   (One tap. Nothing to install, nothing to learn.)

BEAT 3 (0:25–0:30)
   🚨 → 👨‍👩‍👧  The FAMILY gets the alert —
   even if everyone is at work, across town, or overseas.
   Verdict in seconds. Call made. Scam stopped.
```

**Narration (~45 words):**
> "Picture this. Grandma is home alone. An unknown number texts her an
> emergency. She doesn't check it, she doesn't install anything — she
> just forwards the message to AWAS. In seconds, AI judges it, and the
> whole family gets alerted — wherever they are. The family protects
> grandma, automatically."

**On-screen text:**
- 0:16 — "Home alone. Unknown number."
- 0:21 — "She forwards it. That's all she does."
- 0:26 — "The family knows. Instantly."

**Editor notes:** this is where the background music starts (soft, hopeful).
Each beat holds ~4–5s. If time is tight in the edit, beat cards can overlap
the first seconds of Shot 3 as a picture-in-picture.

---

## SHOT 3 — LIVE DEMO PART 1: THE CHECK (0:30 – 0:55) · 25s

**Goal:** show the core magic — forward → verdict — on real screens.

**Visuals (laptop screen recording, dashboard open at
awas-scam-shield.vercel.app):**
1. (0:30–0:35) Quick establishing pan of the family dashboard — hero,
   stats, panel. Move fast; details come later.
2. (0:35–0:50) Switch to Telegram on screen (phone mirroring or Telegram
   Desktop): paste this message to the bot:
   ```
   Tuan, ada saman JPJ RM500 belum bayar. Bayar sekarang sebelum warrant
   keluar: jpj-online.xyz
   ```
   Show the verdict reply arriving: 🔴 + evidence.
3. (0:50–0:55) Cut to the dashboard — the same message has appeared in
   history with its evidence chips. Circle/highlight it briefly.

**Narration (~55 words):**
> "Here's how it works. A family member receives something suspicious…
> and forwards it to AWAS. In seconds, three layers go to work: the
> message is checked against official Malaysian government scam lists,
> pattern analysis hunts for scam mechanics, and Malaysia's own AI —
> ILMU — judges the whole message. The verdict arrives with evidence,
> not just a score."

**On-screen text:**
- 0:35 — "Step 1: Forward the suspicious message"
- 0:44 — "Step 2: Three layers analyze it" *(optionally flash the 3-layer
  diagram: Government lists → Patterns → ILMU AI)*
- 0:52 — "Step 3: Verdict with evidence"

**Editor notes:** keep the verdict reply on screen a full 3 seconds —
that's the product.

---

## SHOT 4 — LIVE DEMO PART 2: THE FAMILY ALERT (0:55 – 1:10) · 15s

**Goal:** the emotional peak — the family-group notification. This is the
differentiator shot; give it the most care. **No waiting on camera:** the
reply really arrives in seconds, so the edit shows it as real-time.

**Visuals (recorded as separate takes, stitched seamlessly):**
1. (0:55–1:00) PHONE screen recording: the family Telegram group — the
   scam message is being sent/forwarded.
2. (1:00–1:03) FLASH CUT with a "⏱ seconds later" chip or a quick whoosh —
   NOT "1 minute later" (the bot is faster than that; don't undersell it).
3. (1:03–1:10) The 🚨 FAMILY ALERT posts into the group. Ideally capture
   the phone's push notification banner sliding in (record the lock
   screen moment if possible — it's the money shot).

**Narration (~40 words):**
> "And here's what makes AWAS different. The moment danger is detected,
> the whole family knows — a real-time alert lands in the family group
> within seconds. So anyone can call grandma before she pays. The family
> protects grandma, automatically."

**On-screen text:**
- 1:01 — "⏱ Seconds later"
- 1:05 — "🚨 The whole family is alerted instantly"
- 1:09 — "Someone calls grandma. Scam stopped."

**Editor notes:** notification sound ON here (first sound effect in the
video). Slight slow-mo or zoom on the alert banner if the recording
allows. Takes were recorded separately — cut tight so it feels live.

---

## SHOT 5 — THE PLATFORM (1:10 – 1:25) · 15s

**Goal:** show breadth — website, languages, multi-family — without
losing pace.

**Visuals (laptop, fast cuts every ~3s):**
1. (1:10–1:13) Website: the checker ("Quick check — no bot needed"):
   paste the gift-card scam → instant verdict.
2. (1:13–1:16) Language toggle: 🇬🇧 EN → 🇲🇾 BM → whole site flips.
3. (1:16–1:19) Dashboard history panel scrolling (contained panel).
4. (1:19–1:22) Admin page: stats, per-user table, scams-per-day.
5. (1:22–1:25) The setup card: "Family alerts — 3 steps."

**Narration (~40 words):**
> "AWAS is a platform, not just a bot. Check messages on the website
> without any bot at all. The entire product speaks Bahasa Malaysia,
> English, and Chinese — one toggle, everywhere, even the AI replies.
> And every family registers with their own code, so alerts stay
> private to each family."

**On-screen text:**
- 1:11 — "No bot? Check on the website"
- 1:14 — "BM · EN · CN — one toggle"
- 1:20 — "Each family. Own code. Own alerts."

**Editor notes:** pace doubles here (quicker cuts). This section proves
"platform" in 15 seconds.

---

## SHOT 6 — ARCHITECTURE + MARKET (1:25 – 1:45) · 20s

**Goal:** two things in twenty seconds — engineering credibility, then
business credibility. One diagram, then one market card.

**Visuals:**

**Part A (1:25–1:35) — Architecture diagram** (static image with
progressive highlights as narration mentions each layer):

```
   WhatsApp ─┐                                ┌─ Dashboard (BM/EN/CN)
   Telegram ─┤→ [ 3-Layer Engine ] → Alerts ─┤
             │   Government lists (2,564)     └─ Family groups 🚨
             │   Pattern signals (24)
             │   ILMU-GLM-5.3 (only path to SAFE)
             └→ Evidence log (Neon Postgres)
```

**Part B (1:35–1:45) — Market card** (white/cream, big numbers, appears
beat by beat):

```
   WHY NOW — THE MARKET

   👵  ~3.5M Malaysians aged 65+ and growing (aging nation)
   💸  RM3.5B+ lost to scams yearly — elderly are the #1 target
   📱  90%+ of seniors already use WhatsApp —
       protection arrives where they already are
   💰  Built on free tiers — RM0 to run, scales to every family
```

*(Verify the 65+ population and WhatsApp figures against a current
public source (DOSM / MCMC) before burning them in — cite on screen.)*

**Narration (~60 words):**
> "Under the hood: official government scam lists, pattern analysis, and
> ILMU-GLM-5.3 — merged conservatively, so AI is the only voice that can
> ever call a message safe. And the market is now: millions of ageing
> Malaysians, billions lost every year, and seniors who already live on
> WhatsApp. AWAS meets them there — and costs almost nothing to run."

**On-screen text:**
- 1:26 — highlight each engine layer as mentioned
- 1:31 — "**Only AI can say SAFE** — conservative by design"
- 1:36 — "Millions of seniors. Billions lost. One toggle."
- 1:42 — "Free-tier deploy: RM0"

**Editor notes:** architecture highlights first, then a clean cut to the
market card. "Only path to safe" as bold text — it's the design
philosophy in four words. Market numbers cite their source in small text.

---

## SHOT 7 — CLOSING / CTA (1:45 – 2:00) · 15s

**Goal:** land the story and the ask.

**Visuals:** Return to the opening scam message, now overlaid with the
AWAS verdict sticker (🟢/🔴). Then final card:

```
   AWAS — Anti-Scam Watch & Alert System
   Built for our grandmothers. Ready for yours.

   🌐 awas-scam-shield.vercel.app
   ✈️ t.me/awas_scam_checker_bot

   ILMUcode: Jom Bina Hackathon · [Your university · Your names]
```

**Narration (~25 words):**
> "AWAS. Built for our grandmother — because the people who raised us
> deserve protection that comes to them. AWAS. Let the family protect
> its own."

**Editor notes:** music resolves. Last 2–3 seconds: silent logo card (clean
end for looping/judges pausing).

---

## TECHNICAL SPEC

| Item | Spec |
|---|---|
| Resolution | 1920×1080 (16:9) minimum; phone shots vertical → place on blurred background |
| Frame rate | 30 fps |
| Format | MP4 (H.264 + AAC) |
| Audio | Voiceover −6dB, music −20dB under voice, notification SFX −8dB |
| Captions | Burned-in (as listed) — judges often watch muted |
| Length | HARD LIMIT 2:00 — leave 2s of silence at the end |

## EDITING ASSEMBLY ORDER

1. Lay voiceover first → it dictates all timing
2. Cut screen segments to match narration beats
3. Add on-screen text per the timestamps above
4. Music: soft ambient from Shot 2; swell at Shot 4 (alert), resolve at Shot 7
5. Final pass: watch muted — every beat should be understandable from
   visuals + captions alone

## PRE-FLIGHT BEFORE EXPORT

- ☐ Verify the RM figure, senior-population and WhatsApp stats + citations
- ☐ Every product shot uses the PRODUCTION URL (not localhost)
- ☐ History cleared before dashboard takes; stats show real usage numbers
- ☐ Video ≤ 2:00 total
- ☐ Family alert shot actually shows YOUR registered group (privacy-safe:
  blur member names if any)
- ☐ No secrets visible anywhere (env values, tokens, Twilio SID)

---

## SHOT/TOOL ASSIGNMENT (who does what)

| Shot | Capture | Tool |
|---|---|---|
| 1 (phone scam) | You | Phone screen-record |
| 2 (scenario storyboard) | ILMUcode can generate images | Any editor / Canva |
| 3, 5, 6 (laptop) | ILMUcode — automated browser recording of the live site | Browser recording feature |
| 4 (phone group alert) | You | Phone screen-record (separate takes) |
| Assembly + titles + export | ILMUcode (needs ffmpeg install) or you in CapCut | ffmpeg / CapCut |
| Voiceover | You (reads the script) | Phone mic / any recorder |
