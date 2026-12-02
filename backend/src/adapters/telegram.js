// Telegram bot adapter — proves the "one brain, many chat apps" platform story.
// Uses long polling (getUpdates) so it works without a public webhook URL,
// ideal for local dev and the hackathon demo.
import { Router } from 'express';
import { processIncomingMessage } from '../routes/analyze.js';
import { formatWhatsAppReply } from '../lib/replies.js';
import { setUserLang, getUserLang } from '../lib/db.js';

const TELEGRAM_API = 'https://api.telegram.org';
const POLL_TIMEOUT_S = 25;

let polling = false;

// Webhook router — used in production (Vercel): Telegram pushes updates here.
export const telegramWebhookRouter = Router();

telegramWebhookRouter.post('/webhook/telegram', async (req, res) => {
  try {
    await handleUpdate(process.env.TELEGRAM_BOT_TOKEN, req.body);
  } catch (err) {
    console.error('telegram webhook error:', err.message);
  }
  // Always 200 quickly so Telegram doesn't retry indefinitely
  res.json({ ok: true });
});

// Polling — local dev only (started by server.js when no webhook is set).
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

// Per-user reply language: persisted in the database (survives serverless
// restarts). Defaults to the sender's Telegram client language; /lang sets
// it sticky.

const LANG_SWITCH_TEXT = {
  bm: 'Bahasa balasan ditukar ke Bahasa Malaysia. 🇲🇾',
  en: 'Reply language changed to English. 🇬🇧',
  cn: '回复语言已更改为中文。 🇨🇳',
};

async function userLanguage(chatId, from) {
  const saved = await getUserLang(String(chatId));
  if (saved) return saved;
  const code = from?.language_code ?? 'en';
  if (code.startsWith('ms')) return 'bm';
  if (code.startsWith('zh')) return 'cn';
  return 'en';
}

const LANG_SWITCH_TEXT = {
  bm: 'Bahasa balasan ditukar ke Bahasa Malaysia. 🇲🇾',
  en: 'Reply language changed to English. 🇬🇧',
  cn: '回复语言已更改为中文。 🇨🇳',
};

async function handleUpdate(token, update) {
  const msg = update.message;
  if (!msg) return;

  const chatId = msg.chat.id;
  const text = (msg.text ?? msg.caption ?? '').trim();

  // Photo message — download the largest size for the vision pipeline
  let imageDataUrl = null;
  if (msg.photo?.length) {
    const fileId = msg.photo[msg.photo.length - 1].file_id;
    imageDataUrl = await downloadTelegramPhoto(token, fileId);
  }

  if (!text && !imageDataUrl) return;

  if (/^(\/start|\/help|hi|hello|hai|help|start)$/i.test(text)) {
    return sendMessage(token, chatId, helpText());
  }

  // /lang bm|en|cn — sticky per-user reply language (persisted in DB)
  const langMatch = text.match(/^\/lang\s+(bm|en|ms|cn|zh)\b/i);
  if (langMatch) {
    const code = langMatch[1].toLowerCase();
    const norm = code === 'ms' ? 'bm' : code === 'zh' ? 'cn' : code;
    await setUserLang(String(chatId), norm);
    return sendMessage(token, chatId, LANG_SWITCH_TEXT[norm]);
  }
  if (/^\/lang\b/i.test(text)) {
    return sendMessage(
      token,
      chatId,
      'Language / Bahasa / 语言:\n/lang bm — Bahasa Malaysia\n/lang en — English\n/lang cn — 中文'
    );
  }

  const lang = await userLanguage(chatId, msg.from);

  const result = await processIncomingMessage({
    platform: 'telegram',
    sender: String(chatId),
    text: text || null,
    imageDataUrl,
    replyLang: lang,
  });

  await sendMessage(token, chatId, formatWhatsAppReply(result));
}

async function downloadTelegramPhoto(token, fileId) {
  const res = await fetch(`${TELEGRAM_API}/bot${token}/getFile?file_id=${fileId}`);
  if (!res.ok) throw new Error(`getFile ${res.status}`);
  const { result } = await res.json();
  const filePath = result.file_path;
  const img = await fetch(`${TELEGRAM_API}/file/bot${token}/${filePath}`);
  if (!img.ok) throw new Error(`photo download ${img.status}`);
  const contentType = img.headers.get('content-type') ?? 'image/jpeg';
  const buf = Buffer.from(await img.arrayBuffer());
  return `data:${contentType};base64,${buf.toString('base64')}`;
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
