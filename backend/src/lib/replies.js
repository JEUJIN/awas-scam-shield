// Formats an AWAS verdict into a short, elderly-friendly WhatsApp reply.

const EMOJI = {
  SCAM: '🚨',
  SUSPICIOUS: '⚠️',
  SAFE: '✅',
  UNCLEAR: '❓',
};

const HEADER = {
  SCAM: 'BAHAYA — KEMUNGKINAN BESAR SCAM',
  SUSPICIOUS: 'AMARAN — MUNGKIN SCAM',
  SAFE: 'Nampak selamat',
  UNCLEAR: 'Tidak pasti',
};

export function formatWhatsAppReply(result) {
  const emoji = EMOJI[result.verdict] ?? '❓';
  const header = HEADER[result.verdict] ?? 'Tidak pasti';

  const lines = [
    `${emoji} ${header}`,
    '',
    result.explanation,
    '',
    `👉 ${result.advice}`,
  ];

  if (process.env.ILMU_API_KEY) {
    lines.push('', '_AWAS — Disemak oleh AI. Kalau ragu-ragu, tanya keluarga dulu._');
  } else {
    lines.push('', '_[MOK AI] Masukkan ILMU_API_KEY dalam .env untuk semakan sebenar._');
  }

  return lines.join('\n');
}
