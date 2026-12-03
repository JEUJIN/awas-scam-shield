// Telegram bot adapter — proves the "one brain, many chat apps" platform story.
// Uses long polling (getUpdates) so it works without a public webhook URL,
// ideal for local dev and the hackathon demo.
import { Router } from 'express';
import { processIncomingMessage } from '../routes/analyze.js';
import { formatWhatsAppReply } from '../lib/replies.js';
import { getSetting, setSetting } from '../lib/db.js';

const TELEGRAM_API = 'https://api.telegram.org';
const POLL_TIMEOUT_S = 25;

// Family-alert texts (one language — the global product language)
const REGISTERED_I18N = {
  en: '🔔 Family alerts ON for this group!\n\nFrom now on, every DANGEROUS (red) scam detected by AWAS — from any family member — will be posted here so everyone can warn the elders in time.\n\nTo move alerts to another group, type /register there.',
  bm: '🔔 Amaran keluarga DIAKTIFKAN untuk kumpulan ini!\n\nMulai sekarang, setiap mesej scam BERBAHAYA (merah) yang dikesan AWAS — daripada mana-mana ahli keluarga — akan dihantar ke sini supaya semua boleh memberi amaran kepada warga emas tepat pada masanya.\n\nUntuk tukar ke kumpulan lain, taip /register di kumpulan itu.',
  cn: '🔔 家庭警报已为此群组开启！\n\n从现在起，AWAS 检测到的每条危险（红色）骗局消息——无论来自哪位家庭成员——都会发布到这里，让大家及时提醒长辈。\n\n要将警报转移到其他群组，请在那个群组中输入 /register。',
};

const ALERT_I18N = {
  en: (content) => `🚨 FAMILY ALERT — DANGEROUS SCAM DETECTED\n\nA message checked by AWAS was flagged as a likely scam:\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 Tell your elders NOW: do not pay, do not click, do not share any codes.`,
  bm: (content) => `🚨 AMARAN KELUARGA — SCAM BERBAHAYA DIPESAN\n\nSatu mesej yang disemak AWAS telah ditanda sebagai scam:\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 Beritahu warga emas anda SEKARANG: jangan bayar, jangan klik, jangan berkongsi sebarang kod.`,
  cn: (content) => `🚨 家庭警报 — 检测到危险骗局\n\nAWAS 检查的一条消息被标记为骗局：\n"${content.slice(0, 120)}${content.length > 120 ? '…' : ''}"\n\n👉 立即告诉您的长辈：不要付款、不要点击、不要提供任何验证码。`,
};

let polling = false;

// Webhook router — used in production (Vercel): Telegram pushes updates here.
export const telegramWebhookRouter = Router();

telegramWebhookRouter.post('/webhook/telegram', async (req, res) => {
  try {
    await handleUpdate(process.env.TELEGRAM_BOT_TOKEN, req.body);
  } catch (err) {
    console.error('telegram webhook error:', err.message, err.stack?.slice(0, 300));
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

// Reply language: the bot uses the GLOBAL product language set by the
// website toggle (stored in the settings table) — one language everywhere.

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

  // /register — designate THIS chat as the family alert destination
  if (/^\/register\b/i.test(text)) {
    await setSetting('alert_chat_id', String(chatId));
    const lang = await getSetting('language', 'en');
    return sendMessage(token, chatId, REGISTERED_I18N[lang] ?? REGISTERED_I18N.en);
  }

  const result = await processIncomingMessage({
    platform: 'telegram',
    sender: String(chatId),
    text: text || null,
    imageDataUrl,
  });

  await sendMessage(token, chatId, formatWhatsAppReply(result));

  // Family alert broadcast: RED verdicts go to the registered family group
  // (from ANY channel — this chat, another chat, or WhatsApp capture).
  if (result.risk_level === 'RED') {
    await broadcastFamilyAlert(token, result, text);
  }
}

async function broadcastFamilyAlert(token, result, content) {
  const alertChatId = await getSetting('alert_chat_id');
  if (!alertChatId) return; // no family group registered yet
  const lang = await getSetting('language', 'en');
  const alertText = (ALERT_I18N[lang] ?? ALERT_I18N.en)(content ?? '(screenshot)');
  // don't double-post in the group that already got the verdict reply
  try {
    const res = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: alertChatId, text: alertText }),
    });
    if (res.ok) console.log(`family alert sent to chat ${alertChatId}`);
  } catch (err) {
    console.error('family alert failed:', err.message);
  }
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
