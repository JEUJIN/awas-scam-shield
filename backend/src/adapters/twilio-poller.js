// Twilio WhatsApp polling adapter — trial-account fallback.
// The trial's Conversations/webhook configuration API is blocked, and the
// auto-reply webhook is Tryout-UI-only, so we poll the Messages REST API
// (free, read-only) for inbound messages and reply via the Messages API.
//
// Started by server.js when TWILIO_POLL=1. Replies only to messages newer
// than the poller's start time, so nothing historical is re-answered.

import { processIncomingMessage } from '../routes/analyze.js';
import { formatWhatsAppReply } from '../lib/replies.js';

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
  await sendWhatsAppReply(sid, from, reply);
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
