// Local route check: is /cron/twilio-poll registered on the app?
process.env.DATABASE_URL ??= '';
const { twilioCronRouter } = await import('../src/adapters/twilio-cron.js');

const layers = twilioCronRouter.stack ?? [];
for (const l of layers) {
  if (l.route) {
    console.log('route:', l.route.path, '| methods:', Object.keys(l.route.methods).join(','));
  }
}
process.exit(0);
