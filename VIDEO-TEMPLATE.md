# 🎬 AWAS Demo Video Template — 2:00 (120 seconds)

> Submission requirement: live link + repo + this video + proof of usage.
> Everything below is a complete shot-by-shot production guide. Follow it
> top to bottom and the edit assembles itself.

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
- Do the phone shots LAST (after laptop shots) so the dashboard shows the message before the phone films it (edit trick, see Shot 4)

---

## SHOT 1 — THE PROBLEM (0:00 – 0:20) · 20s

**Goal:** make the judge feel the threat in the first 10 seconds.

**Visuals (what's on screen):**
1. (0:00–0:08) Your PHONE screen recording: a realistic scam message received
   on WhatsApp — fake JPJ fine or "anak darurat" bank text, full screen.
   Let it sit; maybe scroll slightly so it feels raw.
2. (0:08–0:20) Cut to a dark title card or the scam message with a red
   vignette overlay + these text lines appearing one by one:
   - "RM 3.5 billion lost to scams in Malaysia"*
   - "Elderly citizens are the #1 target"
   - "Existing tools assume THEY will check. They won't."

**Narration (read slowly, ~45 words):**
> "Every week, my grandmother receives messages like this. Fake fines.
> Fake banks. Fake emergencies. Malaysia loses billions to scams every
> year — and the elderly are the number one target. The problem was never
> the tools… it's that those tools assume grandma will use them. She won't."

**On-screen text (burned-in captions):**
- 0:02 — "Every week."
- 0:08 — "RM3.5B+ lost yearly to scams in Malaysia" *(verify number against a
  current public source before burning it in — cite on screen)*
- 0:15 — "She will never install an anti-scam app."

**Editor notes:** somber tone, no music yet. Slight zoom-in on the scam
message (Ken Burns 5%) adds tension.

---

## SHOT 2 — THE IDEA / SOLUTION STATEMENT (0:20 – 0:30) · 10s

**Goal:** flip the model in one sentence — this is the thesis shot.

**Visuals:** Clean title card on white/cream background (matches the site):

```
        AWAS — Anti-Scam Watch & Alert System

   Grandma doesn't check messages.
   THE FAMILY DOES.
        ────────────────────
   Forward → AI verdict → Family alert
```

**Narration (~28 words):**
> "So we built AWAS. Grandma doesn't check anything — the family does.
> Anyone forwards a suspicious message, AI judges it in seconds, and the
> whole family gets alerted before money leaves her account."

**Editor notes:** this is where the background music starts (soft, hopeful).
Hold the card long enough to read (~6s minimum).

---

## SHOT 3 — LIVE DEMO PART 1: THE CHECK (0:30 – 0:55) · 25s

**Goal:** show the core magic — forward → verdict — on real screens.

**Visuals (laptop screen recording, dashboard open at
awas-scam-shield.vercel.app):**
1. (0:30–0:35) Quick establishing pan of the family dashboard — hero,
   stats, cream panel. Move fast; details come later.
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

## SHOT 4 — LIVE DEMO PART 2: THE FAMILY ALERT (0:55 – 1:20) · 25s

**Goal:** the emotional peak — the family-group notification. This is the
differentiator shot; give it the most care.

**Visuals:**
1. (0:55–1:05) PHONE screen recording: the family Telegram group — the
   scam message is sent, then the verdict reply lands, then…
2. (1:05–1:15) The 🚨 FAMILY ALERT posts into the group. Ideally capture
   the phone's push notification banner sliding in (record the lock
   screen moment if possible — it's the money shot).
3. (1:15–1:20) Quick split screen or cut back to the laptop dashboard:
   stats ticking ("scams caught" increments live).

**Narration (~50 words):**
> "But here's what makes AWAS different. The moment danger is detected,
> the whole family knows. A real-time alert lands in the family group —
> 'a dangerous scam has been flagged' — so anyone can call grandma before
> she pays. The family protects grandma, automatically."

**On-screen text:**
- 1:06 — "🚨 The whole family is alerted instantly"
- 1:14 — "Someone calls grandma. Scam stopped."

**Editor notes:** notification sound ON here (first sound effect in the
video). Slight slow-mo or zoom on the alert banner if the recording
allows.

---

## SHOT 5 — THE PLATFORM (1:20 – 1:40) · 20s

**Goal:** show breadth — website, languages, multi-family — without
losing pace.

**Visuals (laptop, fast cuts every ~4s):**
1. (1:20–1:24) Website: the checker ("Quick check — no bot needed"):
   paste the gift-card scam → instant verdict.
2. (1:24–1:28) Language toggle: 🇬🇧 EN → 🇲🇾 BM → whole site flips.
3. (1:28–1:32) Dashboard history panel scrolling (contained panel).
4. (1:32–1:36) Admin page: stats, per-user table, scams-per-day.
5. (1:36–1:40) The setup card: "Family alerts — 3 steps."

**Narration (~45 words):**
> "AWAS is a platform, not just a bot. Check messages on the website
> without any bot at all. The entire product speaks Bahasa Malaysia,
> English, and Chinese — one toggle, everywhere, even the AI replies.
> And every family registers with their own code, so alerts stay private
> to each family."

**On-screen text:**
- 1:21 — "No bot? Check on the website"
- 1:25 — "BM · EN · CN — one toggle"
- 1:33 — "Each family. Own code. Own alerts."

**Editor notes:** pace doubles here (quicker cuts). This section proves
"platform" in 20 seconds.

---

## SHOT 6 — ARCHITECTURE (1:40 – 1:50) · 10s

**Goal:** one diagram, ten seconds, credibility. Judges see engineering.

**Visuals:** Animated architecture diagram (can be a static image with
progressive highlights):

```
   WhatsApp ─┐                                ┌─ Dashboard (BM/EN/CN)
   Telegram ─┤→ [ 3-Layer Engine ] → Alerts ─┤
             │   Government lists (2,564)     └─ Family groups 🚨
             │   Pattern signals (24)
             │   ILMU-GLM-5.3 (only path to SAFE)
             └→ Evidence log (Neon Postgres)
```

**Narration (~30 words):**
> "Under the hood: official government scam lists, pattern analysis, and
> ILMU-GLM-5.3 — merged conservatively, so AI is the only voice that can
> ever call a message safe. Built entirely on free tiers."

**Editor notes:** highlight each layer as narration mentions it. The
phrase "only path to safe" on screen as bold text — it's the design
philosophy in four words.

---

## SHOT 7 — CLOSING / CTA (1:50 – 2:00) · 10s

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

**Editor notes:** music resolves. Last 2 seconds: silent logo card (clean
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

- ☐ Verify the RM figure/citation is current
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
| 2 (title card) | ILMUcode can generate image | Any editor / Canva |
| 3, 5, 6 (laptop) | ILMUcode — automated browser recording of the live site | Browser recording feature |
| 4 (phone group alert) | You | Phone screen-record |
| Assembly + titles + export | ILMUcode (needs ffmpeg install) or you in CapCut | ffmpeg / CapCut |
| Voiceover | You (reads the script) | Phone mic / any recorder |
