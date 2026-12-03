// Production Twilio polling endpoint — called by Vercel cron every minute.
// Reads recent inbound messages from the Messages API (free, read-only),
// processes any newer than our last-seen marker (stored in settings),
// and fires the family-group alert for RED verdicts.
import { Router } from 'express';
import { processIncomingMessage } from '../routes/analyze.js';
import { getSetting, setSetting } from '../lib/db.js';

export const twilioCronRouter = Router();

const TWILIO_BASE = 'https://api.twilio.com/2010-04-01/Accounts';

function authHeader() {
  const basic = Buffer.from(
    `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
  ).toString('base64');
  return { Authorization: `Basic ${basic}` };
}

twilioCronRouter.post('/cron/twilio-poll', async (req, res) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const botNumber = (process.env.TWILIO_WHATSAPP_NUMBER ?? '').replace('whatsapp:', '');
  if (!sid || !botNumber) return res.json({ ok: true, skipped: 'no twilio config' });

  // Guard: also allow manual GET for quick checks
  try {
    const url = `${TWILIO_BASE}/${sid}/Messages.json?PageSize=50&To=whatsapp%3A%2B${botNumber.slice(1)}`;
    const r = await fetch(url, { headers: authHeader() });
    if (!r.ok) throw new Error(`messages list ${r.status}`);
    const data = await r.json();

    // marker: ISO timestamp of the last processed inbound message
    const lastSeen = new Date(await getSetting('twilio_last_seen', '2000-01-01T00:00:00Z'));
    let newest = lastSeen;
    let processed = 0;

    for (const msg of data.messages ?? []) {
      if (msg.direction !== 'inbound' || !msg.body) continue;
      const sentAt = new Date(msg.date_created);
      if (sentAt <= lastSeen) continue;

      // analyze + log + alert (reply attempt is trial-blocked; that's fine)
      const result = await processIncomingMessage({
        platform: 'whatsapp',
        sender: msg.from,
        text: msg.body,
        imageDataUrl: null,
        imagePath: null,
      });
      processed++;
      if (sentAt > newest) newest = sentAt;
    }

    if (processed > 0) {
      await setSetting('twilio_last_seen', newest.toISOString());
    }
    res.json({ ok: true, processed });
  } catch (err) {
    console.error('twilio cron error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// GET alias for manual verification without cron
twilioCronRouter.get('/cron/twilio-poll', async (req, res) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const botNumber = (process.env.TWILIO_WHATSAPP_NUMBER ?? '').replace('whatsapp:', '');
  if (!sid || !botNumber) return res.json({ ok: true, skipped: 'no twilio config' });

  try {
    const url = `${TWILIO_BASE}/${sid}/Messages.json?PageSize=50&To=whatsapp%3A%2B${botNumber.slice(1)}`;
    const r = await fetch(url, { headers: authHeader() });
    if (!r.ok) throw new Error(`messages list ${r.status}`);
    const data = await r.json();

    const lastSeen = new Date(await getSetting('twilio_last_seen', '2000-01-01T00:00:00Z'));
    let newest = lastSeen;
    let processed = 0;

    for (const msg of data.messages ?? []) {
      if (msg.direction !== 'inbound' || !msg.body) continue;
      const sentAt = new Date(msg.date_created);
      if (sentAt <= lastSeen) continue;

      const result = await processIncomingMessage({
        platform: 'whatsapp',
        sender: msg.from,
        text: msg.body,
        imageDataUrl: null,
        imagePath: null,
      });
      processed++;
      if (sentAt > newest) newest = sentAt;
    }

    if (processed > 0) {
      await setSetting('twilio_last_seen', newest.toISOString());
    }
    res.json({ ok: true, processed });
  } catch (err) {
    console.error('twilio cron error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});
