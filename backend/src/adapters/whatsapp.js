import { Router } from 'express';
import { processIncomingMessage } from '../routes/analyze.js';
import { formatWhatsAppReply } from '../lib/replies.js';

// Twilio WhatsApp webhook adapter.
// Twilio POSTs form-encoded fields: From, Body, NumMedia, MediaUrl0...
// We reply with TwiML so Twilio sends the response as the WhatsApp reply.
export const whatsappRouter = Router();

const HELP_TEXT =
  '👋 Hi, AWAS here!\n\n' +
  'Received a message that feels suspicious? Just forward it (or a screenshot) to this number.\n\n' +
  'AWAS will check it and reply within seconds — whether it is a scam or not.';

whatsappRouter.post('/webhook/whatsapp', async (req, res) => {
  const from = req.body.From ?? '';
  const body = (req.body.Body ?? '').trim();
  const mediaCount = Number(req.body.NumMedia ?? 0);
  const mediaUrl = mediaCount > 0 ? req.body.MediaUrl0 : null;

  // Empty message with no media — send help text
  if (!body && !mediaUrl) {
    return sendTwiml(res, HELP_TEXT);
  }

  if (/^(hi|hello|hai|help|tolong|mula|start)$/i.test(body)) {
    return sendTwiml(res, HELP_TEXT);
  }

  try {
    const result = await processIncomingMessage({
      platform: 'whatsapp',
      sender: from,
      text: body || null,
      imageDataUrl: null, // wired to vision pipeline when ILMU key is set
      imagePath: mediaUrl,
    });
    sendTwiml(res, formatWhatsAppReply(result));
  } catch (err) {
    console.error('whatsapp webhook error:', err.message);
    sendTwiml(res, 'Sorry, AWAS is having a problem right now. Please try again later. 🙏');
  }
});

function sendTwiml(res, message) {
  res.set('Content-Type', 'text/xml');
  res.send(
    `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`
  );
}

function escapeXml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
