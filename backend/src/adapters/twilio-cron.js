// Production Twilio polling endpoint — pinged by an external scheduler
// (cron-job.org, every minute). Reads recent inbound messages from the
// Messages API (free, read-only), processes any newer than our last-seen
// marker (stored in settings), and fires the family-group alert for RED
// verdicts. Never sends outbound WhatsApp messages (trial-blocked anyway).
import { Router } from 'express';
import { processIncomingMessage } from '../routes/analyze.js';
import { getSetting, setSetting } from '../lib/db.js';

export const twilioCronRouter = Router();

const TWILIO_BASE = 'https://api.twilio.com/2010-04-01/Accounts';
const TELEGRAM_API = 'https://api.telegram.org';

const ALERT_I18N = {
  en: (content) => `🚨 FAMILY ALERT — DANGEROUS SCAM DETECTED\n\nA message checked by AWAS was flagged as a likely scam:\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 Tell your elders NOW: do not pay, do not click, do not share any codes.`,
  bm: (content) => `🚨 AMARAN KELUARGA — SCAM BERBAHAYA DIPESAN\n\nSatu mesej yang disemak AWAS telah ditanda sebagai scam:\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 Beritahu warga emas anda SEKARANG: jangan bayar, jangan klik, jangan berkongsi sebarang kod.`,
  cn: (content) => `🚨 家庭警报 — 检测到危险骗局\n\nAWAS 检查的一条消息被标记为骗局：\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 立即告诉您的长辈：不要付款、不要点击、不要提供任何验证码。`,
};

async function broadcastFamilyAlert(result, content) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const alertChatId = await getSetting('alert_chat_id');
  if (!token || !alertChatId) return;
  const lang = await getSetting('language', 'en');
  const alertText = (ALERT_I18N[lang] ?? ALERT_I18N.en)(content ?? '(screenshot)');
  try {
    const res = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: alertChatId, text: alertText }),
    });
    if (res.ok) console.log(`family alert sent to chat ${alertChatId}`);
    else console.error('family alert send failed:', res.status, (await res.text()).slice(0, 150));
  } catch (err) {
    console.error('family alert failed:', err.message);
  }
}

function authHeader() {
  const basic = Buffer.from(
    `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
  ).toString('base64');
  return { Authorization: `Basic ${basic}` };
}

async function processNewInboundMessages() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const botNumber = (process.env.TWILIO_WHATSAPP_NUMBER ?? '').replace('whatsapp:', '');
  if (!sid || !botNumber) return { ok: true, skipped: 'no twilio config' };

  const url = `${TWILIO_BASE}/${sid}/Messages.json?PageSize=50&To=whatsapp%3A%2B${botNumber.slice(1)}`;
  const r = await fetch(url, { headers: authHeader() });
  if (!r.ok) throw new Error(`messages list ${r.status}`);
  const data = await r.json();

  // marker: timestamp of the last processed inbound message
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

    // Family alert: RED verdicts broadcast to the registered group
    if (result.risk_level === 'RED') {
      await broadcastFamilyAlert(result, msg.body);
    }
  }

  if (processed > 0) {
    await setSetting('twilio_last_seen', newest.toISOString());
  }
  return { ok: true, processed };
}

// POST — what the scheduler hits
twilioCronRouter.post('/cron/twilio-poll', async (req, res) => {
  try {
    res.json(await processNewInboundMessages());
  } catch (err) {
    console.error('twilio cron error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// GET — manual verification
twilioCronRouter.get('/cron/twilio-poll', async (req, res) => {
  try {
    res.json(await processNewInboundMessages());
  } catch (err) {
    console.error('twilio cron error:', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});
