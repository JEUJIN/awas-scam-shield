// Telegram bot adapter — proves the "one brain, many chat apps" platform story.
// Uses long polling (getUpdates) so it works without a public webhook URL,
// ideal for local dev and the hackathon demo.
import { Router } from 'express';
import { processIncomingMessage } from '../routes/analyze.js';
import { formatWhatsAppReply } from '../lib/replies.js';
import {
  getSetting,
  upsertFamily,
  getFamilyByCode,
  getFamilyByGroup,
  linkChatToFamily,
  unlinkChat,
  getChatFamily,
  getFamilyMembersCount,
  generateFamilyCode,
} from '../lib/db.js';

const TELEGRAM_API = 'https://api.telegram.org';
const POLL_TIMEOUT_S = 25;

// Family-alert texts (one language — the global product language)
const REGISTERED_I18N = {
  en: (code, count) => `✅ Family alerts ON for this group!\n\nYour family code: ${code}\n\nShare it with family members — they type /link ${code} in their PRIVATE chat with AWAS, and any dangerous scam they check will alert this group.\n\nMembers linked so far: ${count}`,
  bm: (code, count) => `✅ Amaran keluarga DIAKTIFKAN untuk kumpulan ini!\n\nKod keluarga anda: ${code}\n\nKongsi dengan ahli keluarga — mereka taip /link ${code} dalam SEMBANG PERIBADI mereka dengan AWAS, dan sebarang scam berbahaya yang mereka semak akan memberi amaran kepada kumpulan ini.\n\nAhli yang telah disambungkan: ${count}`,
  cn: (code, count) => `✅ 家庭警报已为此群组开启！\n\n您的家庭代码：${code}\n\n与家人分享 — 他们在与 AWAS 的私聊中输入 /link ${code}，之后他们检查到的任何危险骗局都会向此群组发送警报。\n\n已连接的成员：${count}`,
};

const LINKED_I18N = {
  en: (code) => `🔗 Linked to your family (code ${code})!\n\nFrom now on, every DANGEROUS scam you check here will alert your family group so they can warn the elders in time.\n\nType /unlink any time to stop alerts from your checks.`,
  bm: (code) => `🔗 Disambungkan ke keluarga anda (kod ${code})!\n\nMulai sekarang, setiap scam BERBAHAYA yang anda semak di sini akan memberi amaran kepada kumpulan keluarga anda supaya mereka dapat memaklumkan warga emas.\n\nTaip /unlink bila-bila masa untuk hentikan amaran.`,
  cn: (code) => `🔗 已连接到您的家庭（代码 ${code}）！\n\n从现在起，您在这里检查的每条危险骗局都会向您的家庭群组发送警报，让家人及时提醒长辈。\n\n随时输入 /unlink 停止警报。`,
};

const LINK_FAIL_I18N = {
  en: '❌ Unknown family code. Ask your family for the code shown when they ran /register in the family group.',
  bm: '❌ Kod keluarga tidak dikenali. Minta kod daripada keluarga anda — kod dipaparkan semasa mereka taip /register dalam kumpulan keluarga.',
  cn: '❌ 未知的家庭代码。请向您的家人索取他们在家庭群组中输入 /register 时显示的代码。',
};

const NOT_MEMBER_I18N = {
  en: '❌ You are not a member of that family group, so this code cannot be linked here.',
  bm: '❌ Anda bukan ahli kumpulan keluarga tersebut, jadi kod ini tidak boleh disambungkan di sini.',
  cn: '❌ 您不是该家庭群组的成员，因此无法在此链接此代码。',
};

const UNLINKED_I18N = {
  en: '✅ Unlinked. Your private checks will no longer send alerts to any family group.',
  bm: '✅ Sambungan diputuskan. Semakan peribadi anda tidak lagi menghantar amaran kepada mana-mana kumpulan keluarga.',
  cn: '✅ 已取消链接。您的私人检查将不再向任何家庭群组发送警报。',
};

const GROUP_ONLY_I18N = {
  en: 'ℹ️ /register is for GROUPS — add AWAS to your family group first, then type /register there.\n\n(In a private chat, use /link CODE to connect your checks to your family.)',
  bm: 'ℹ️ /register adalah untuk KUMPULAN — tambahkan AWAS ke kumpulan keluarga anda dahulu, kemudian taip /register di situ.\n\n(Dalam sembang peribadi, gunakan /link KOD untuk sambungkan semakan anda kepada keluarga.)',
  cn: 'ℹ️ /register 仅用于群组 — 先将 AWAS 添加到您的家庭群组，然后在那里输入 /register。\n\n（在私聊中，使用 /link 代码 将您的检查连接到您的家庭。）',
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
  // The analysis (AI capped at 6s) + alert + reply must finish inside the
  // Vercel hobby ~10s function window, so the handler is awaited fully.
  // Serverless freezes the function after the response, so background work
  // after res.json() would never run — no fire-and-forget here.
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

  const chatType = msg.chat?.type ?? 'private'; // private | group | supergroup
  const isGroup = chatType === 'group' || chatType === 'supergroup';
  const lang = async () => (await getSetting('language', 'en')) || 'en';

  // /register — GROUPS ONLY: create/register a family and get its code
  if (/^\/register\b/i.test(text)) {
    if (!isGroup) {
      return sendMessage(token, chatId, GROUP_ONLY_I18N[await lang()] ?? GROUP_ONLY_I18N.en);
    }
    // one family per group: reuse the existing code if this group already registered
    let code = generateFamilyCode();
    // (re-register refreshes the same group; a NEW code each time would orphan
    // existing member links, so we look up any family bound to this group)
    const existing = await getFamilyByGroup(String(chatId));
    if (existing) code = existing.code;
    await upsertFamily(code, String(chatId), msg.chat?.title ?? null);
    const count = await getFamilyMembersCount(code);
    return sendMessage(token, chatId, (REGISTERED_I18N[await lang()] ?? REGISTERED_I18N.en)(code, count));
  }

  // /link CODE — PRIVATE CHATS: bind this chat to a family
  const linkMatch = text.match(/^\/link\s+(FAM-[A-Z2-9]{4})\b/i);
  if (linkMatch) {
    const code = linkMatch[1].toUpperCase();
    const family = await getFamilyByCode(code);
    if (!family) {
      return sendMessage(token, chatId, LINK_FAIL_I18N[await lang()] ?? LINK_FAIL_I18N.en);
    }
    // security: the linker must be a member of that family's group
    const isMember = await isChatMemberOfGroup(token, chatId, family.group_chat_id);
    if (!isMember) {
      return sendMessage(token, chatId, NOT_MEMBER_I18N[await lang()] ?? NOT_MEMBER_I18N.en);
    }
    await linkChatToFamily(String(chatId), code);
    return sendMessage(token, chatId, (LINKED_I18N[await lang()] ?? LINKED_I18N.en)(code));
  }
  if (/^\/link\b/i.test(text)) {
    return sendMessage(token, chatId, LINK_FAIL_I18N[await lang()] ?? LINK_FAIL_I18N.en);
  }

  // /unlink — PRIVATE CHATS: stop this chat's alerts
  if (/^\/unlink\b/i.test(text)) {
    await unlinkChat(String(chatId));
    return sendMessage(token, chatId, UNLINKED_I18N[await lang()] ?? UNLINKED_I18N.en);
  }

  const result = await processIncomingMessage({
    platform: 'telegram',
    sender: String(chatId),
    text: text || null,
    imageDataUrl,
  });

  // Family alert routing (per family, fully isolated):
  //   message checked IN a group      -> alert that group (if it's a family)
  //   message checked in private chat -> alert the linked family's group
  //   unlinked private chat           -> no alert (private checks stay private)
  // The alert is sent BEFORE the verdict reply: on short-lived serverless
  // functions the reply must not be allowed to preempt the alert.
  if (result.risk_level === 'RED') {
    let alertChatId = null;
    if (isGroup) {
      const family = await getFamilyByGroup(String(chatId));
      alertChatId = family?.group_chat_id ?? null;
    } else {
      const family = await getChatFamily(String(chatId));
      alertChatId = family?.group_chat_id ?? null;
    }
    if (alertChatId) {
      const alertSent = await sendFamilyAlert(token, alertChatId, result, text);
      if (!alertSent) {
        // never swallow the alert: retry once synchronously
        await sendFamilyAlert(token, alertChatId, result, text);
      }
    }
  }

  const verdictReply = formatWhatsAppReply(result);
  await sendMessage(token, chatId, sanitizeForTelegram(verdictReply));
}

// Send the alert to ONE family group (isolated per family).
// Returns true when Telegram accepted the message.
async function sendFamilyAlert(token, alertChatId, result, content) {
  const lang = await getSetting('language', 'en');
  const alertText = sanitizeForTelegram(
    (ALERT_I18N[lang] ?? ALERT_I18N.en)(content ?? '(screenshot)')
  );
  try {
    const res = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: alertChatId, text: alertText }),
    });
    if (res.ok) {
      console.log(`family alert sent to chat ${alertChatId}`);
      return true;
    }
    console.error('family alert send failed:', res.status, (await res.text()).slice(0, 150));
    return false;
  } catch (err) {
    console.error('family alert failed:', err.message);
    return false;
  }
}

// Telegram rejects text containing lone surrogates or invalid UTF-8
// sequences (e.g. unusual unicode in forwarded scam text) with
// 400 "strings must be encoded in UTF-8" — which silently killed family
// alerts for those messages. Strip anything that isn't valid,
// encodable unicode before sending.
function sanitizeForTelegram(s) {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (cp >= 0xd800 && cp <= 0xdfff) continue; // lone surrogates
    out += ch;
  }
  // Belt-and-braces: re-encode through a UTF-8 round trip
  return Buffer.from(out, 'utf8').toString('utf8');
}

// Security check: is the private-chat user a member of the family's group?
// Uses getChatMember — the linker must already be in that group.
async function isChatMemberOfGroup(token, userId, groupChatId) {
  try {
    const res = await fetch(
      `${TELEGRAM_API}/bot${token}/getChatMember?chat_id=${groupChatId}&user_id=${userId}`
    );
    if (!res.ok) return false;
    const data = await res.json();
    const status = data.result?.status;
    // left/kicked are not members; member/administrator/creator/restricted are
    return ['member', 'administrator', 'creator', 'restricted'].includes(status);
  } catch {
    return false;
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
    'AWAS will check it and reply within seconds — whether it is a scam or not.\n\n' +
    'FAMILY ALERTS: register your family group with /register, then link ' +
    'your private chat with /link CODE so dangerous scams alert your whole family.'
  );
}
