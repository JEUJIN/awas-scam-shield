// Spin up the app on port 3939 and hit /cron/twilio-poll locally.
import 'dotenv/config';
process.env.PORT = '3939';

const { default: app } = await import('../src/server.js');

await new Promise((r) => setTimeout(r, 2000));
try {
  const res = await fetch('http://localhost:3939/cron/twilio-poll');
  console.log('local GET status:', res.status);
  console.log('body:', (await res.text()).slice(0, 250));
} catch (e) {
  console.log('fetch failed:', e.message);
}
process.exit(0);
