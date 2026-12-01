// The brain of AWAS: calls ILMU-GLM-5.3 to judge whether a message is a scam.
// Falls back to a clearly-marked MOCK verdict when no ILMU_API_KEY is set,
// so the whole pipeline is testable before the key is dropped into .env.
// Reply language is English by default (Malay support planned post-build-week).

const ILMU_MODEL = 'ilmu-glm-5.3';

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

Return STRICT JSON only, no markdown, no extra text:
{
  "verdict": "SCAM" | "SUSPICIOUS" | "SAFE" | "UNCLEAR",
  "risk_level": "RED" | "YELLOW" | "GREEN",
  "scam_type": "<short-kebab-case-tag or null>",
  "confidence": 0.0-1.0,
  "explanation": "<2-3 short sentences in SIMPLE ENGLISH, warm tone, for an elderly person. Explain WHY it looks like a scam: e.g. 'Banks never ask for your TAC code through WhatsApp.'>",
  "advice": "<one short action in simple English, e.g. 'Do not pay. Do not click the link. Tell your family first.'>"
}`;

export async function analyzeMessage({ text, imageDataUrl = null }) {
  if (!process.env.ILMU_API_KEY) {
    return mockAnalyze(text);
  }

  const userContent = imageDataUrl
    ? [
        { type: 'text', text: `Message screenshot to analyze:\n${text ?? '(no caption)'}` },
        { type: 'image_url', image_url: { url: imageDataUrl } },
      ]
    : `Message to analyze:\n${text}`;

  const res = await fetch(`${process.env.ILMU_API_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.ILMU_API_KEY}`,
    },
    body: JSON.stringify({
      model: ILMU_MODEL,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`ILMU API error ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  const parsed = JSON.parse(data.choices[0].message.content);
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
  };
}

// Deterministic keyword-based mock used only when ILMU_API_KEY is missing.
// Clearly marked in the reply so it is never mistaken for a real verdict.
function mockAnalyze(text) {
  const t = (text ?? '').toLowerCase();
  const red = [
    /tacs?\b|otp|kod pengesahan|one[- ]time password/,
    /akaun (anda )?(dibekukan|disekat|disuspend|deactivat)/,
    /denda|saman|warrant|polis|pdrm|lhdn|jkr\b|jpj|kastam/,
    /bayar segera|segera|tunggu lambat|sebelum .*(?:petang|malam|jam)|dalam \d+ (jam|hari)/,
    /menang|hadiah|lucky draw|bonus|claim|klik pautan|klik link|bit\.ly|tinyurl|\.(xyz|online|info|club)\b|http/,
    /pinjaman|modal|kerja sambilan|like video|part[- ]?time job/,
    /bank (officer|pegawai|negara|islam|rakyat|simpanan|maybank|cimb|ambank|hsbc|ocbc)/,
    /transfer (sekarang|ke akaun|rm|wang)/,
    /nombor akaun|no akaun|atm|kad pengenalan|ic number|verify your identity/,
    // mule account / easy-money recruitment
    /pinjam(kan)? (akaun|bank)|komisen|mule|no risk.*legal|untung mudah|duit mudah/,
    // investment / guaranteed returns
    /guarantee|pulangan|pelaburan|trading platform| untung \d+|dapat rm\d+.*(seminggu|sehari|sebulan)/,
    // love scam openers
    /\bdear\b|my love|special connection|offshore project|widow(er)?\b|engineer from (london|us|uk)/,
  ];
  const isRed = red.some((re) => re.test(t));
  const isBenign =
    /mak|ayah|nak|tok|wan|nenek|salam|assalam|jumaat|solat|makan|kuih|nasi|rumah|cucu/.test(t) ||
    /meeting|reminder|appointment|team|office|class|assignment|schedule|reservation/.test(t) ||
    /delivered|order|shopee|lazada|tracking|parcel .* (sudah|has)/.test(t) ||
    /futsal|badminton|makan angin|penang|sabtu|esok|jumpa/.test(t);

  let verdict, risk_level, explanation, advice, scam_type = null;

  if (isRed) {
    verdict = 'SCAM';
    risk_level = 'RED';
    scam_type = t.includes('denda') || t.includes('saman') || t.includes('jpj')
      ? 'fake-fine'
      : /tacs?\b|otp|pengesahan/.test(t)
        ? 'bank-impersonation'
        : /menang|hadiah|lucky/.test(t)
          ? 'prize-scam'
          : 'urgency-scam';
    explanation = '[MOCK] This message shows scam warning signs: it asks for urgent action, money, or personal details. Authorities and banks never ask for payments or TAC codes through WhatsApp.';
    advice = '[MOCK] Do not pay. Do not click the link. Tell your family first.';
  } else if (isBenign && !isRed) {
    verdict = 'SAFE';
    risk_level = 'GREEN';
    explanation = '[MOCK] This looks like a normal personal message. No scam signs detected.';
    advice = '[MOCK] Looks safe. If unsure, ask your family first.';
  } else {
    verdict = 'UNCLEAR';
    risk_level = 'YELLOW';
    explanation = '[MOCK] This message is not clear enough to judge. Better to be careful.';
    advice = '[MOCK] Do not pay anything yet. Show it to your family to check together.';
  }

  return {
    verdict,
    risk_level,
    scam_type,
    confidence: isRed || isBenign ? 0.6 : 0.3,
    explanation,
    advice,
  };
}
