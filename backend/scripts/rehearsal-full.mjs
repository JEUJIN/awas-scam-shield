// FULL PRODUCTION REHEARSAL — simulates exactly what happens when your
// next WhatsApp message arrives, using the PRODUCTION code path locally.
// Does NOT send any WhatsApp message (quota untouched). The only side
// effects: one Telegram alert to the registered family group (real, this
// is the verification you want) and one DB row (deletable after).
import 'dotenv/config';

const BASE = 'http://localhost:3941';

// Boot the real production app
process.env.PORT = '3941';
const { default: app } = await import('../src/server.js');
await new Promise((r) => setTimeout(r, 2500));

// 1. Push the last-seen marker BACK so the cron re-processes your real,
//    already-received JPJ message (read from Twilio's log — no new message)
const pg = (await import('postgres')).default(process.env.DATABASE_URL, { max: 1 });
await pg`UPDATE settings SET value = '2026-12-03T10:19:00Z' WHERE key = 'twilio_last_seen'`;
const check = await pg`SELECT value FROM settings WHERE key = 'twilio_last_seen'`;
console.log('marker rewound to:', check[0].value, '(will re-process the 10:19:22 inbound)');
await pg.end();

// 2. Hit the production cron endpoint (same one cron-job.org pings)
const res = await fetch(`${BASE}/cron/twilio-poll`);
const body = await res.json();
console.log('cron result:', JSON.stringify(body), '| HTTP', res.status);

process.exit(0);
