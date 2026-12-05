import { Router } from 'express';
import { analyzeMessage } from '../lib/brain.js';
import { detectSignals } from '../lib/signals.js';
import { insertMessage, updateVerdict, getSetting, setSetting } from '../lib/db.js';
import { fetchImageAsDataUrl } from '../lib/media.js';

// Platform-agnostic core: any adapter (WhatsApp, Telegram, ...) calls this.
export const analyzeRouter = Router();

// Global product language: the website toggle writes it, the bots read it.
analyzeRouter.get('/api/language', async (req, res) => {
  res.json({ lang: await getSetting('language', 'en') });
});

analyzeRouter.post('/api/language', async (req, res) => {
  const { lang } = req.body ?? {};
  if (!['bm', 'en', 'cn'].includes(lang)) {
    return res.status(400).json({ error: 'lang must be bm, en, or cn' });
  }
  await setSetting('language', lang);
  res.json({ ok: true, lang });
});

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

  // Bots always reply in the GLOBAL product language (website toggle).
  // Adapters may pass replyLang (web checker uses the browser choice),
  // but the global setting wins for chat channels.
  const globalLang = await getSetting('language', 'en');
  const effectiveLang = platform === 'web' ? (replyLang ?? globalLang) : globalLang;

  let result;
  try {
    result = await analyzeMessage({ text, imageDataUrl, replyLang: effectiveLang });
  } catch (err) {
    console.error('analysis failed for message', id, err.message);
    // AI unavailable/timed out: fall back to the pattern-signal layer so an
    // obvious scam still gets flagged RED (family alert path stays alive)
    // instead of collapsing every long message to YELLOW.
    const { signals } = detectSignals(text ?? '', effectiveLang);
    const strongCount = signals.filter((s) => s.strength === 'strong').length;
    const signalScore = strongCount * 2 + (signals.length - strongCount);
    const scammy = signalScore >= 3;
    result = {
      verdict: scammy ? 'SCAM' : 'UNCLEAR',
      risk_level: scammy ? 'RED' : 'YELLOW',
      scam_type: null,
      confidence: scammy ? 0.7 : 0.3,
      explanation: scammy
        ? 'The AI was slow for this long message, but classic scam patterns were detected, so AWAS is flagging it as dangerous.'
        : 'Sorry, AWAS could not fully check this long message right now.',
      advice: scammy
        ? 'Do not pay or click anything. Verify with your family or the official source directly.'
        : 'Do not pay anything yet. Check with your family.',
      evidence: signals.map((s) => s.reason),
    };
  }

  updateVerdict(id, result)
    .catch((err) => console.error('verdict save failed:', err.message));
  return { id, ...result };
}
