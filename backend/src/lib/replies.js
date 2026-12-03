// Formats an AWAS verdict into a short, elderly-friendly reply.
// Every part of the reply (header, footer) uses ONE language, matching
// the language the AI was told to use for explanation/advice.

const I18N = {
  en: {
    headers: {
      SCAM: '🚨 DANGER — VERY LIKELY A SCAM',
      SUSPICIOUS: '⚠️ WARNING — POSSIBLE SCAM',
      SAFE: '✅ Looks safe',
      UNCLEAR: '❓ Not sure',
    },
    evidence: 'Evidence:',
    footer: '_AWAS — Checked by AI. If unsure, ask your family first._',
    mockFooter: '_[MOCK AI] Set ILMU_API_KEY in .env for real checking._',
  },
  bm: {
    headers: {
      SCAM: '🚨 BAHAYA — KEMUNGKINAN BESAR SCAM',
      SUSPICIOUS: '⚠️ AMARAN — MUNGKIN SCAM',
      SAFE: '✅ Nampak selamat',
      UNCLEAR: '❓ Tidak pasti',
    },
    evidence: 'Bukti:',
    footer: '_AWAS — Disemak oleh AI. Kalau ragu-ragu, tanya keluarga anda dulu._',
    mockFooter: '_[MOCK AI] Masukkan ILMU_API_KEY dalam .env untuk semakan sebenar._',
  },
  cn: {
    headers: {
      SCAM: '🚨 危险 — 很可能是骗局',
      SUSPICIOUS: '⚠️ 警告 — 可能是骗局',
      SAFE: '✅ 看起来安全',
      UNCLEAR: '❓ 不确定',
    },
    evidence: '证据：',
    footer: '_AWAS — 由 AI 检查。如有疑问，请先询问家人。_',
    mockFooter: '_[MOCK AI] 设置 ILMU_API_KEY 以启用真实检查。_',
  },
};

export function formatWhatsAppReply(result) {
  const t = I18N[result.replyLang ?? 'en'] ?? I18N.en;
  const header = t.headers[result.verdict] ?? t.headers.UNCLEAR;

  // evidence may arrive as an array or its JSON-string form (DB round-trip)
  let evidence = result.evidence;
  if (typeof evidence === 'string') {
    try { evidence = JSON.parse(evidence); } catch { evidence = []; }
  }

  const lines = [
    `${header}`,
    '',
    result.explanation,
  ];

  if (Array.isArray(evidence) && evidence.length > 0) {
    lines.push('', t.evidence);
    evidence.forEach((e) => lines.push(`  • ${e}`));
  }

  lines.push('', `👉 ${result.advice}`);

  if (process.env.ILMU_API_KEY) {
    lines.push('', t.footer);
  } else {
    lines.push('', t.mockFooter);
  }

  return lines.join('\n');
}
