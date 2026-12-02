// Direct brain probe: does replyLang reach the prompt? One call.
import 'dotenv/config';
import { analyzeMessage } from '../src/lib/brain.js';

const r = await analyzeMessage({
  text: 'Bapa, saya dah sampai rumah dengan selamat malam ini',
  replyLang: 'cn',
});
console.log('verdict:', r.verdict, r.risk_level);
console.log('explanation:', (r.explanation || '').slice(0, 250));
process.exit(0);
