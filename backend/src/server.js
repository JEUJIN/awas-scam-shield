import 'dotenv/config';
import express from 'express';
import { analyzeRouter } from './routes/analyze.js';
import { whatsappRouter } from './adapters/whatsapp.js';
import { startTelegramBot } from './adapters/telegram.js';
import { listMessages } from './lib/db.js';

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

// Dashboard data endpoint
app.get('/api/messages', (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 100), 500);
  res.json(listMessages(limit));
});

app.use('/', whatsappRouter);

app.listen(PORT, () => {
  console.log(`AWAS backend running on http://localhost:${PORT}`);
  console.log(`AI mode: ${process.env.ILMU_API_KEY ? 'ILMU-GLM-5.3' : 'MOCK (set ILMU_API_KEY in .env)'}`);
  startTelegramBot();
});
