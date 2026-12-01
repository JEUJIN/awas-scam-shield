// Telegram bot adapter — proves the "one brain, many chat apps" platform story.
// Uses long polling (getUpdates) so it works without a public webhook URL,
// ideal for local dev and the hackathon demo.
import { processIncomingMessage } from '../routes/analyze.js';
import { formatWhatsAppReply } from '../lib/replies.js';

const TELEGRAM_API = 'https://api.telegram.org';
const POLL_TIMEOUT_S = 25;

let polling = false;

export function startTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.log('Telegram adapter idle: TELEGRAM_BOT_TOKEN not set');
    return;
  }
  if (polling) return;
  polling = true;
  console.log('Telegram adapter: polling for messages...');
  pollLoop(token, 0);
}

async function pollLoop(token, offset) {
  while (polling) {
    try {
      const res = await fetch(
        `${TELEGRAM_API}/bot${token}/getUpdates?timeout=${POLL_TIMEOUT_S}&offset=${offset}`
      );
      if (!res.ok) throw new Error(`getUpdates ${res.status}`);
      const data = await res.json();

      for (const update of data.result ?? []) {
        offset = update.update_id + 1;
        handleUpdate(token, update).catch((err) =>
          console.error('telegram update error:', err.message)
        );
      }
    } catch (err) {
      console.error('telegram poll error:', err.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

async function handleUpdate(token, update) {
  const msg = update.message;
  if (!msg?.text) return; // photos arrive via a different flow — v2

  const chatId = msg.chat.id;
  const text = msg.text.trim();

  if (/^(\/start|\/help|hi|hello|hai|help|start)$/i.test(text)) {
    return sendMessage(token, chatId, helpText());
  }

  const result = await processIncomingMessage({
    platform: 'telegram',
    sender: String(chatId),
    text,
    imageDataUrl: null,
  });

  await sendMessage(token, chatId, formatWhatsAppReply(result));
}

async function sendMessage(token, chatId, text) {
  const res = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  if (!res.ok) {
    console.error('telegram sendMessage failed:', res.status, await res.text());
  }
}

function helpText() {
  return (
    '👋 Hi, AWAS here!\n\n' +
    'Received a message that feels suspicious? Just forward it (or a screenshot) to this chat.\n\n' +
    'AWAS will check it and reply within seconds — whether it is a scam or not.'
  );
}
