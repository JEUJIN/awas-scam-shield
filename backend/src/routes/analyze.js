import { Router } from 'express';
import { analyzeMessage } from '../lib/brain.js';
import { insertMessage, updateVerdict } from '../lib/db.js';

// Platform-agnostic core: any adapter (WhatsApp, Telegram, ...) calls this.
export const analyzeRouter = Router();

analyzeRouter.post('/analyze', async (req, res) => {
  try {
    const { text, image_data_url } = req.body ?? {};
    if (!text && !image_data_url) {
      return res.status(400).json({ error: 'Provide "text" and/or "image_data_url".' });
    }

    const result = await analyzeMessage({ text, imageDataUrl: image_data_url ?? null });
    res.json(result);
  } catch (err) {
    console.error('analyze error:', err.message);
    res.status(502).json({ error: 'AI analysis failed' });
  }
});

// Full pipeline used by chat adapters: persist + analyze + persist verdict.
export async function processIncomingMessage({ platform, sender, text, imageDataUrl, imagePath }) {
  const id = insertMessage({
    platform,
    sender,
    content_type: imageDataUrl ? 'image' : 'text',
    content: text,
    image_path: imagePath ?? null,
  });

  let result;
  try {
    result = await analyzeMessage({ text, imageDataUrl });
  } catch (err) {
    console.error('analysis failed for message', id, err.message);
    result = {
      verdict: 'UNCLEAR',
      risk_level: 'YELLOW',
      scam_type: null,
      confidence: 0.3,
      explanation: 'Maaf, AWAS tidak dapat semak mesej ini sekarang.',
      advice: 'Jangan bayar apa-apa dulu. Semak dengan keluarga anda.',
    };
  }

  updateVerdict(id, result);
  return { id, ...result };
}
