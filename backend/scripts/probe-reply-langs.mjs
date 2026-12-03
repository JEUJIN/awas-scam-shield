// Renders the full formatted reply for the same scam in each language.
import 'dotenv/config';
import { analyzeMessage } from '../src/lib/brain.js';
import { formatWhatsAppReply } from '../src/lib/replies.js';

const TEXT = 'Kerja sambilan mudah! Gaji RM400 sehari, join group Telegram kami: t.me/easy_jobs2';

for (const lang of ['cn', 'bm', 'en']) {
  const r = await analyzeMessage({ text: TEXT, replyLang: lang });
  console.log(`\n=== ${lang.toUpperCase()} REPLY ===`);
  console.log(formatWhatsAppReply(r));
}
process.exit(0);
