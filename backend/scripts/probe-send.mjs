// Diagnostic: can the bot sendMessage to a chat directly? (one message)
import 'dotenv/config';

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.argv[2] ?? '1365415578';

const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ chat_id: chatId, text: '🔧 Diagnostic: reply-path test' }),
});
console.log('status:', res.status);
console.log('body:', (await res.text()).slice(0, 250));
process.exit(0);
