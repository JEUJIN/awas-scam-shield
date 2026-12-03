import 'dotenv/config';
import express from 'express';
import { analyzeRouter } from './routes/analyze.js';
import { adminRouter } from './routes/admin.js';
import { whatsappRouter } from './adapters/whatsapp.js';
import { startTelegramBot, telegramWebhookRouter } from './adapters/telegram.js';
import { startTwilioPoller } from './adapters/twilio-poller.js';
import { twilioCronRouter } from './adapters/twilio-cron.js';
import { listMessages, dbMode } from './lib/db.js';
import { runSuite } from './tests/suite.js';

const app = express();
const PORT = process.env.PORT ?? 3000;

// Twilio webhooks arrive as form-encoded; other clients as JSON
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: '10mb' }));

app.get('/health', (req, res) => {
  res.json({
    ok: true,
    service: 'awas-backend',
    ai: process.env.ILMU_API_KEY ? 'ilmu-glm-5.3' : 'mock',
    db: dbMode,
  });
});

app.use('/', analyzeRouter);
app.use('/', adminRouter);

// Telegram webhook route (production); polling is used for local dev only
app.use('/', telegramWebhookRouter);

// Twilio WhatsApp polling endpoint (production — Vercel cron hits it every minute)
app.use('/', twilioCronRouter);

// Dashboard data endpoint
app.get('/api/messages', async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  res.json(await listMessages(limit));
});

// Test-suite report (used by the dashboard demo)
app.get('/api/test-report', async (req, res) => {
  try {
    res.json(await runSuite());
  } catch (err) {
    console.error('test-report error:', err.message);
    res.status(500).json({ error: 'test run failed' });
  }
});

// CORS for the deployed dashboard (different origin in production)
app.use((req, res, next) => {
  const allowed = process.env.DASHBOARD_ORIGIN;
  if (allowed) {
    res.setHeader('Access-Control-Allow-Origin', allowed);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
});

app.use('/', whatsappRouter);

// Export the app for serverless deployment; listen only when run directly
if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`AWAS backend running on http://localhost:${PORT}`);
    console.log(`AI mode: ${process.env.ILMU_API_KEY ? 'ILMU-GLM-5.3' : 'MOCK (set ILMU_API_KEY in .env)'}`);
    console.log(`DB mode: ${dbMode}`);
    if (!process.env.TELEGRAM_WEBHOOK_URL) {
      startTelegramBot();
    } else {
      console.log('Telegram: webhook mode (TELEGRAM_WEBHOOK_URL set) — poller disabled');
    }
    if (process.env.TWILIO_POLL === '1') {
      startTwilioPoller();
    } else {
      console.log('Twilio poller idle: set TWILIO_POLL=1 to enable (trial-account mode)');
    }
  });
}

export default app;
