import { Router } from 'express';
import { analyzeMessage } from '../lib/brain.js';
import { insertMessage, updateVerdict } from '../lib/db.js';
import { fetchImageAsDataUrl } from '../lib/media.js';

// Platform-agnostic core: any adapter (WhatsApp, Telegram, ...) calls this.
export const analyzeRouter = Router();

analyzeRouter.post('/analyze', async (req, res) => {
  try {
    const { text, image_data_url, image_url, lang } = req.body ?? {};
    if (!text && !image_data_url && !image_url) {
      return res.status(400).json({ error: 'Provide "text" and/or "image_data_url"/"image_url".' });
    }

    let imageDataUrl = image_data_url ?? null;
    if (!imageDataUrl && image_url) {
      imageDataUrl = await fetchImageAsDataUrl(image_url);
    }

    const result = await analyzeMessage({ text, imageDataUrl, replyLang: lang });

    // Log web checks too (attempts via web vs bots), including their verdict
    try {
      const id = await insertMessage({
        platform: 'web',
        sender: null,
        content_type: imageDataUrl ? 'image' : 'text',
        content: text,
        image_path: null,
      });
      await updateVerdict(id, result);
    } catch (e) {
      console.error('web log failed:', e.message);
    }

    res.json(result);
  } catch (err) {
    console.error('analyze error:', err.message);
    res.status(502).json({ error: 'AI analysis failed', detail: err.message.slice(0, 300) });
  }
});

// Full pipeline used by chat adapters: persist + analyze + persist verdict.
export async function processIncomingMessage({ platform, sender, text, imageDataUrl, imagePath, replyLang }) {
  const id = await insertMessage({
    platform,
    sender,
    content_type: imageDataUrl ? 'image' : 'text',
    content: text,
    image_path: imagePath ?? null,
  });

  let result;
  try {
    result = await analyzeMessage({ text, imageDataUrl, replyLang });
  } catch (err) {
    console.error('analysis failed for message', id, err.message);
    result = {
      verdict: 'UNCLEAR',
      risk_level: 'YELLOW',
      scam_type: null,
      confidence: 0.3,
      explanation: 'Sorry, AWAS could not check this message right now.',
      advice: 'Do not pay anything yet. Check with your family.',
    };
  }

  updateVerdict(id, result)
    .catch((err) => console.error('verdict save failed:', err.message));
  return { id, ...result };
}
