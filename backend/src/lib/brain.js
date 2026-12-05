// The brain of AWAS: a three-layer verdict engine (see IMPLEMENTATION-PLAN.md 2b).
//
//   Layer 1 — Known-threat lookup (override power): instant RED with cited evidence.
//   Layer 2 — Pattern signals (escalation power): can push verdicts up, never down.
//   Layer 3 — ILMU-GLM-5.3 (the decider): the ONLY path to SAFE.
//
// Without ILMU_API_KEY the engine runs in warning mode: layers 1–2 work,
// verdicts are capped at YELLOW (mock-labeled) — never GREEN.

import { checkKnownThreats } from './threats.js';
import { detectSignals } from './signals.js';

const ILMU_MODEL = process.env.ILMU_MODEL ?? 'ilmu-glm-5.3';
const ILMU_BASE = process.env.ILMU_API_URL ?? 'https://api.ilmu.ai/v1';

const SYSTEM_PROMPT = `You are AWAS, a scam-detection assistant protecting elderly Malaysians.

Your job: judge whether a forwarded message (text or a transcribed screenshot) is a scam.

Context on Malaysian scam landscape — the message may be in Malay, English, Chinese, or mixed:
- Fake government/bank urgency: "JPJ denda", "akaun dibekukan", LHDN/PDRM threats demanding immediate payment
- Macau scam: fake police/official demanding transfers or personal details
- Bank officer impersonation: fake "officer" asking for TAC/OTP codes or account details
- "Anak/darurat" scam: pretending to be a family member in trouble needing money urgently
- Love scam, job scam (part-time "like videos" jobs), parcel/customs fee scam, prize/lucky draw scam
- Phishing links to fake bank login pages, e-wallet (Touch 'n Go, GrabPay) top-up requests
- Mule account recruitment: offering money to lend your bank account

Genuine family/friend messages: casual chat, food photos, prayer greetings, real appointments.

Rules:
1. NEVER return SAFE with high confidence unless the message is clearly benign personal communication.
2. When unsure, lean SUSPICIOUS/UNCLEAR — the cost of missing a scam is far higher than a false alarm.
3. Anything asking for money transfer, OTP/TAC, bank details, or clicking a login link is at minimum SUSPICIOUS.
4. CRITICAL: the "explanation" AND "advice" fields MUST be written in <REPLY_LANGUAGE> — the exact same single language. NEVER mix in another language, even if the user's message itself is in a different language. The reader only understands <REPLY_LANGUAGE>.

Return STRICT JSON only, no markdown, no extra text:
{
  "verdict": "SCAM" | "SUSPICIOUS" | "SAFE" | "UNCLEAR",
  "risk_level": "RED" | "YELLOW" | "GREEN",
  "scam_type": "<short-kebab-case-tag or null>",
  "confidence": 0.0-1.0,
  "explanation": "<2-3 short sentences in <REPLY_LANGUAGE>, warm tone, for an elderly person. Explain WHY it looks like a scam: e.g. 'Banks never ask for your TAC code through WhatsApp.'>",
  "advice": "<one short action in <REPLY_LANGUAGE> ONLY — same language as the explanation, no other language mixed in, e.g. 'Do not pay. Do not click the link. Tell your family first.'>"
}`;

const LANG_NAMES = { bm: 'Bahasa Malaysia (simple, warm tone)', en: 'simple English', cn: '简体中文（简单、亲切）' };

// Layer 1 (no-AI instant RED) reply text per language — the whole reply
// stays in ONE language.
const THREAT_HIT_I18N = {
  en: (ev) => ({
    explanation: `This message mentions something on an official government warning list: ${ev.join('; ')}. This is a known scam operation.`,
    advice: 'Do not pay. Do not click any link. Report it to your family and the National Scam Response Centre (997).',
  }),
  bm: (ev) => ({
    explanation: `Mesej ini menyebut sesuatu yang ada dalam senarai amaran rasmi kerajaan: ${ev.join('; ')}. Ini adalah operasi scam yang telah dikenal pasti.`,
    advice: 'Jangan bayar. Jangan klik apa-apa pautan. Lapor kepada keluarga anda dan Pusat Tindak Balas Scam Kebangsaan (997).',
  }),
  cn: (ev) => ({
    explanation: `这条消息提到了官方政府警告名单上的内容：${ev.join('；')}。这是已知的骗局。`,
    advice: '不要付款。不要点击任何链接。请向家人报告，并拨打全国诈骗应对中心热线（997）。',
  }),
};

const RISK_ORDER = { YELLOW: 1, RED: 2 };
const VERDICT_ORDER = { SAFE: 0, UNCLEAR: 1, SUSPICIOUS: 2, SCAM: 3 };

/**
 * Main entry: runs the three layers and merges conservatively.
 * Returns { verdict, risk_level, scam_type, confidence, explanation, advice, evidence }.
 */


export async function analyzeMessage({ text, imageDataUrl = null, replyLang = 'en' }) {
  // ---- Layer 1: known-threat lookup (override power) ----
  const threat = await checkKnownThreats(text ?? '');
  const lang = LANG_NAMES[replyLang] ? replyLang : 'en';

  if (threat.hit) {
    return {
      verdict: 'SCAM',
      risk_level: 'RED',
      scam_type: 'listed-entity',
      confidence: 0.98,
      replyLang: lang,
      ...THREAT_HIT_I18N[lang](threat.evidence),
      evidence: threat.evidence,
    };
  }

  // ---- Layer 3: the AI brain (proposes a verdict) ----
  let proposal;
  const replyLanguage = lang;
  if (process.env.ILMU_API_KEY) {
    proposal = await callIlmu({ text, imageDataUrl, replyLang: replyLanguage });
  } else {
    proposal = mockProposal(text);
  }

  let { verdict, risk_level } = proposal;

  // ---- Layer 2: weighted signal escalation (never downgrades) ----
  const { signals } = detectSignals(text ?? '', replyLanguage);
  const strongCount = signals.filter((s) => s.strength === 'strong').length;
  const weakCount = signals.length - strongCount;
  const signalScore = strongCount * 2 + weakCount; // weighted co-occurrence
  const reasons = signals.map((s) => s.reason);

  // "BNM Golden Rules": near-certain scam combos regardless of phrasing.
  // Real Malaysian authorities never ask citizens to transfer funds, and
  // OTP-stealer APKs / OTP+link are credential-harvesting signatures.
  const has = (id) => signals.some((s) => s.id === id);
  const goldenRule =
    (has('authority-claim') && (has('transfer-request') || has('payment-demand') || has('safe-account-ploy'))) ||
    has('apk-sideload') ||
    (has('otp-request') && has('link-verify'));

  if (goldenRule) {
    // escalate straight to RED (upward-only; never produces SAFE)
    verdict = 'SCAM';
    risk_level = 'RED';
  } else if (signalScore >= 3) {
    // multi-signal scams (e.g. prize + urgency + claim) escalate one tier;
    // SUSPICIOUS proposals land on RED, YELLOW lands on RED too
    verdict = 'SCAM';
    risk_level = 'RED';
  } else if (signalScore >= 2) {
    // single strong signal or signal+signal: never allow SAFE; a strong
    // proposal escalates one tier (e.g. withdrawal-fee SUSPICIOUS -> RED)
    if (strongCount >= 1 && VERDICT_ORDER[verdict] >= VERDICT_ORDER.SUSPICIOUS) {
      verdict = escalateVerdict(verdict);
      risk_level = escalateRisk(risk_level);
    } else if (verdict === 'SAFE' || risk_level === 'GREEN') {
      verdict = 'UNCLEAR';
      risk_level = 'YELLOW';
    }
  }

  // Mock mode invariant: no AI, no GREEN — warning mode only.
  if (!process.env.ILMU_API_KEY && risk_level === 'GREEN') {
    verdict = 'UNCLEAR';
    risk_level = 'YELLOW';
  }

  return {
    ...proposal,
    verdict,
    risk_level,
    evidence: reasons,
    replyLang,
  };
}

function escalateVerdict(v) {
  const order = VERDICT_ORDER[v] ?? 1;
  const next = ['SAFE', 'UNCLEAR', 'SUSPICIOUS', 'SCAM'][Math.min(order + 1, 3)];
  return next === 'SAFE' ? 'UNCLEAR' : next;
}

function escalateRisk(r) {
  return r === 'GREEN' ? 'YELLOW' : 'RED';
}

// ---------------- ILMU-GLM-5.3 ----------------

async function callIlmu({ text, imageDataUrl, replyLang = 'en' }) {
  const replyLanguage = LANG_NAMES[replyLang] ? replyLang : 'en';
  const system = SYSTEM_PROMPT.replace(
    '<REPLY_LANGUAGE>',
    LANG_NAMES[replyLanguage]
  );
  const userContent = imageDataUrl
    ? [
        { type: 'text', text: `Message screenshot to analyze:\n${text ?? '(no caption)'}` },
        { type: 'image_url', image_url: { url: imageDataUrl } },
      ]
    : `Message to analyze:\n${text}`;

  const res = await fetch(`${ILMU_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.ILMU_API_KEY}`,
    },
    // Hard cap: Vercel hobby functions die at ~10s total, and long messages
    // can take the AI 8s+. Capping the AI at 6s keeps the whole pipeline
    // (analysis + family alert + reply) inside the window; on timeout the
    // signal layer still produces a verdict and the alert still fires.
    signal: AbortSignal.timeout(Number(process.env.ILMU_TIMEOUT_MS ?? 6000)),
    body: JSON.stringify({
      model: ILMU_MODEL,
      temperature: 0.1,
      max_tokens: 600,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`ILMU API error ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error(`ILMU returned no content: ${JSON.stringify(data).slice(0, 200)}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error(`ILMU returned non-JSON: ${content.slice(0, 200)}`);
  }
  return normalizeVerdict(parsed);
}

function normalizeVerdict(v) {
  const allowed = ['SCAM', 'SUSPICIOUS', 'SAFE', 'UNCLEAR'];
  const verdict = allowed.includes(v.verdict) ? v.verdict : 'UNCLEAR';
  const risk = ['RED', 'YELLOW', 'GREEN'].includes(v.risk_level) ? v.risk_level : 'YELLOW';
  return {
    verdict,
    risk_level: risk,
    scam_type: v.scam_type ?? null,
    confidence: Math.min(Math.max(Number(v.confidence) || 0.5, 0), 1),
    explanation: v.explanation ?? '',
    advice: v.advice ?? 'Do not pay anything. Tell your family first.',
    evidence: [],
  };
}

// ---------------- Mock proposal (warning mode, no key) ----------------

function mockProposal(text) {
  const t = (text ?? '').toLowerCase();
  const { signals } = detectSignals(text ?? '', 'en');
  const strong = signals.filter((s) => s.strength === 'strong').length;
  const weak = signals.length - strong;

  let verdict, risk_level, explanation, advice, scam_type = null;

  const isMule = /pinjam(kan)? (akaun|bank)|komisen|mule/.test(t);
  const isInvest = /guarantee|trading platform|pelaburan|crypto/.test(t);
  const isLove = /\bdear\b|special connection|offshore project/.test(t);

  if (signals.length === 0) {
    verdict = 'UNCLEAR';
    risk_level = 'YELLOW';
    explanation = '[MOCK] This message is not clear enough to judge without the AI. Better to be careful.';
    advice = '[MOCK] Do not pay anything yet. Show it to your family to check together.';
  } else {
    // The mock PROPOSES using the same weighted score as the merge
    // (strong=2, weak=1); escalation math in analyzeMessage decides.
    const score = signals.reduce((sum, s) => sum + (s.strength === 'strong' ? 2 : 1), 0);
    verdict = score >= 4 ? 'SCAM' : score >= 2 ? 'SUSPICIOUS' : 'UNCLEAR';
    risk_level = verdict === 'SCAM' ? 'RED' : 'YELLOW';
    scam_type = isMule
      ? 'mule-recruitment'
      : isInvest
        ? 'investment-scam'
        : isLove
          ? 'love-scam'
          : verdict === 'SCAM'
            ? 'urgency-scam'
            : null;
    explanation = `[MOCK] This message shows scam warning signs (${signals.map((s) => s.reason).join(', ')}). The real AI verdict activates when the ILMU API key is set.`;
    advice = '[MOCK] Do not pay. Do not click the link. Tell your family first.';
  }

  return {
    verdict,
    risk_level,
    scam_type,
    confidence: verdict === 'SCAM' ? 0.6 : 0.4,
    explanation,
    advice,
    evidence: [],
  };
}
