// Diagnostic: does formatWhatsAppReply crash when evidence is a JSON
// STRING (as returned by processIncomingMessage after DB round-trip)?
import { formatWhatsAppReply } from '../src/lib/replies.js';

const cases = [
  { name: 'evidence array', result: { verdict: 'SCAM', risk_level: 'RED', replyLang: 'cn', explanation: 'x', advice: 'y', evidence: ['a', 'b'] } },
  { name: 'evidence JSON string', result: { verdict: 'SCAM', risk_level: 'RED', replyLang: 'cn', explanation: 'x', advice: 'y', evidence: '["a","b"]' } },
  { name: 'evidence null', result: { verdict: 'SCAM', risk_level: 'RED', replyLang: 'cn', explanation: 'x', advice: 'y', evidence: null } },
];

for (const c of cases) {
  try {
    const out = formatWhatsAppReply(c.result);
    console.log(`OK   ${c.name} -> len ${out.length}`);
  } catch (e) {
    console.log(`CRASH ${c.name} -> ${e.message}`);
  }
}
process.exit(0);
