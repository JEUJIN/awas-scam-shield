// Twilio WhatsApp polling adapter — trial-account fallback.
// The trial's Conversations/webhook configuration API is blocked, and the
// auto-reply webhook is Tryout-UI-only, so we poll the Messages REST API
// (free, read-only) for inbound messages and reply via the Messages API.
//
// Started by server.js when TWILIO_POLL=1. Replies only to messages newer
// than the poller's start time, so nothing historical is re-answered.

import { processIncomingMessage } from '../routes/analyze.js';
import { formatWhatsAppReply } from '../lib/replies.js';
import { getSetting, setSetting } from '../lib/db.js';

const TELEGRAM_API = 'https://api.telegram.org';

const ALERT_I18N = {
  en: (content) => `🚨 FAMILY ALERT — DANGEROUS SCAM DETECTED\n\nA message checked by AWAS was flagged as a likely scam:\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 Tell your elders NOW: do not pay, do not click, do not share any codes.`,
  bm: (content) => `🚨 AMARAN KELUARGA — SCAM BERBAHAYA DIPESAN\n\nSatu mesej yang disemak AWAS telah ditanda sebagai scam:\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 Beritahu warga emas anda SEKARANG: jangan bayar, jangan klik, jangan berkongsi sebarang kod.`,
  cn: (content) => `🚨 家庭警报 — 检测到危险骗局\n\nAWAS 检查的一条消息被标记为骗局：\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 立即告诉您的长辈：不要付款、不要点击、不要提供任何验证码。`,
};

// RED verdicts captured via WhatsApp also alert the registered family group
// (grandma's channel feeds the same alarm as Telegram).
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
    if (res.ok) console.log(`family alert (whatsapp capture) sent to chat ${alertChatId}`);
  } catch (err) {
    console.error('family alert failed:', err.message);
  }
}

const TWILIO_BASE = 'https://api.twilio.com/2010-04-01/Accounts';

function authHeader() {
  const basic = Buffer.from(
    `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
  ).toString('base64');
  return { Authorization: `Basic ${basic}` };
}

let polling = false;

export function startTwilioPoller() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const botNumber = (process.env.TWILIO_WHATSAPP_NUMBER ?? '').replace('whatsapp:', '');

  if (!sid || !token || !botNumber) {
    console.log('Twilio poller idle: Twilio credentials not set');
    return;
  }
  if (polling) return;
  polling = true;
  console.log(`Twilio poller: watching inbound messages to ${botNumber}...`);
  pollLoop(sid, botNumber);
}

async function pollLoop(sid, botNumber) {
  // Only answer messages that arrive after the poller starts
  let lastSeen = new Date();

  while (polling) {
    try {
      const url = `${TWILIO_BASE}/${sid}/Messages.json?PageSize=50&To=whatsapp%3A%2B${botNumber.slice(1)}`;
      const res = await fetch(url, { headers: authHeader() });
      if (!res.ok) throw new Error(`messages list ${res.status}: ${await res.text()}`);
      const data = await res.json();

      for (const msg of data.messages ?? []) {
        const sentAt = new Date(msg.date_sent);
        const isInbound = msg.direction === 'inbound';
        const isNew = sentAt > lastSeen;

        if (isInbound && isNew && msg.body) {
          lastSeen = sentAt;
          await handleInbound(sid, msg).catch((err) =>
            console.error('twilio inbound error:', err.message)
          );
        }
      }
    } catch (err) {
      console.error('twilio poll error:', err.message);
    }
    await new Promise((r) => setTimeout(r, 10000));
  }
}

async function handleInbound(sid, msg) {
  const from = msg.from; // e.g. whatsapp:+60177796956
  const body = (msg.body ?? '').trim();

  console.log(`twilio inbound: ${from}: ${body.slice(0, 60)}`);

  const result = await processIncomingMessage({
    platform: 'whatsapp',
    sender: from,
    text: body || null,
    imageDataUrl: null,
    imagePath: null,
  });

  const reply = formatWhatsAppReply(result);
  await sendWhatsAppReply(sid, from, reply).catch(async (err) => {
    // trial-template wall: the verdict is still logged + dashboarded; alert the family group regardless
    console.error('whatsapp reply blocked (trial):', err.message);
  });

  if (result.risk_level === 'RED') {
    await broadcastFamilyAlert(result, body);
  }
}

async function sendWhatsAppReply(sid, to, text) {
  const botNumber = process.env.TWILIO_WHATSAPP_NUMBER;
  const res = await fetch(`${TWILIO_BASE}/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      ...authHeader(),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      From: `whatsapp:+${botNumber.replace('+', '')}`,
      To: to,
      Body: text.slice(0, 1500), // WhatsApp text limit safety
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    // Trial free-form restriction? surface it clearly for the fallback path
    console.error(`twilio send failed ${res.status}:`, err.slice(0, 300));
    throw new Error(`send failed ${res.status}`);
  }
  const data = await res.json();
  console.log(`twilio reply sent: ${data.sid}`);
}
