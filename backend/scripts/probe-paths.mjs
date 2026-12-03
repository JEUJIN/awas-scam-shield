// Local sanity: both /cron/twilio-poll and /health on the same app instance.
import 'dotenv/config';
process.env.PORT = '3940';
const { default: app } = await import('../src/server.js');
await new Promise((r) => setTimeout(r, 2500));
for (const p of ['/cron/twilio-poll', '/health']) {
  try {
    const res = await fetch('http://localhost:3940' + p);
    console.log(p, '->', res.status);
  } catch (e) {
    console.log(p, 'ERR', e.message);
  }
}
process.exit(0);
