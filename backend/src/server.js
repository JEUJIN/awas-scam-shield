import 'dotenv/config';
import express from 'express';
import { analyzeRouter } from './routes/analyze.js';
import { adminRouter } from './routes/admin.js';
import { whatsappRouter } from './adapters/whatsapp.js';
import { startTelegramBot } from './adapters/telegram.js';
import { listMessages } from './lib/db.js';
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
  });
});

app.use('/', analyzeRouter);
app.use('/', adminRouter);

// Dashboard data endpoint
app.get('/api/messages', (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  res.json(listMessages(limit));
});

// Dashboard data endpoint
app.get('/api/messages', (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  res.json(listMessages(limit));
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

app.listen(PORT, () => {
  console.log(`AWAS backend running on http://localhost:${PORT}`);
  console.log(`AI mode: ${process.env.ILMU_API_KEY ? 'ILMU-GLM-5.3' : 'MOCK (set ILMU_API_KEY in .env)'}`);
  startTelegramBot();
});
