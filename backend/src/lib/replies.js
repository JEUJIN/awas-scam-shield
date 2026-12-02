// Formats an AWAS verdict into a short, elderly-friendly WhatsApp reply.

const EMOJI = {
  SCAM: '🚨',
  SUSPICIOUS: '⚠️',
  SAFE: '✅',
  UNCLEAR: '❓',
};

const HEADER = {
  SCAM: 'DANGER — VERY LIKELY A SCAM',
  SUSPICIOUS: 'WARNING — POSSIBLE SCAM',
  SAFE: 'Looks safe',
  UNCLEAR: 'Not sure',
};

export function formatWhatsAppReply(result) {
  const emoji = EMOJI[result.verdict] ?? '❓';
  const header = HEADER[result.verdict] ?? 'Not sure';

  const lines = [
    `${emoji} ${header}`,
    '',
    result.explanation,
  ];

  if (result.evidence?.length) {
    lines.push('', 'Evidence:');
    result.evidence.forEach((e) => lines.push(`  • ${e}`));
  }

  lines.push('', `👉 ${result.advice}`);

  if (process.env.ILMU_API_KEY) {
    lines.push('', '_AWAS — Checked by AI. If unsure, ask your family first._');
  } else {
    lines.push('', '_[MOCK AI] Set ILMU_API_KEY in .env for real checking._');
  }

  return lines.join('\n');
}
