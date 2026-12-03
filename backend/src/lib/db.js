// Dual-driver database layer:
//   Production (Vercel + Neon): set DATABASE_URL (postgres) — persistent log
//   Local dev: no DATABASE_URL — SQLite file, identical API
//
// All consumers use the exported functions; the driver choice is invisible.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USE_POSTGRES = !!process.env.DATABASE_URL;

// ---------------------------------------------------------------------------
// SQLite driver (local dev)
// ---------------------------------------------------------------------------
let sqlite = null;
let pg = null;

if (!USE_POSTGRES) {
  const { default: Database } = await import('better-sqlite3');
  const dataDir = path.join(__dirname, '..', '..', 'data');
  const dbPath = process.env.DATABASE_PATH
    ? path.isAbsolute(process.env.DATABASE_PATH)
      ? process.env.DATABASE_PATH
      : path.resolve(__dirname, '..', process.env.DATABASE_PATH)
    : path.join(dataDir, 'awas.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      sender TEXT,
      content_type TEXT NOT NULL,
      content TEXT,
      image_path TEXT,
      verdict TEXT,
      risk_level TEXT,
      scam_type TEXT,
      confidence REAL,
      explanation TEXT,
      advice TEXT,
      evidence TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at DESC);

    CREATE TABLE IF NOT EXISTS threats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      value TEXT NOT NULL,
      display_name TEXT,
      source TEXT NOT NULL,
      date_added TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_threats_value ON threats(value);
    CREATE INDEX IF NOT EXISTS idx_threats_type ON threats(type);
  `);

  try {
    sqlite.prepare('ALTER TABLE messages ADD COLUMN evidence TEXT').run();
  } catch (err) {
    if (!/duplicate column name/i.test(err.message)) throw err;
  }
} else {
  const { default: postgres } = await import('postgres');
  pg = postgres(process.env.DATABASE_URL, { max: 3, idle_timeout: 20 });
  // Ensure schema exists (idempotent, safe to run on every cold start)
  await pg.unsafe(`
    CREATE TABLE IF NOT EXISTS messages (
      id SERIAL PRIMARY KEY,
      platform TEXT NOT NULL,
      sender TEXT,
      content_type TEXT NOT NULL,
      content TEXT,
      image_path TEXT,
      verdict TEXT,
      risk_level TEXT,
      scam_type TEXT,
      confidence REAL,
      explanation TEXT,
      advice TEXT,
      evidence TEXT,
      created_at TEXT NOT NULL DEFAULT (now()::text)
    );
    CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at DESC);

    CREATE TABLE IF NOT EXISTS threats (
      id SERIAL PRIMARY KEY,
      type TEXT NOT NULL,
      value TEXT NOT NULL,
      display_name TEXT,
      source TEXT NOT NULL,
      date_added TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_threats_value ON threats(value);
    CREATE INDEX IF NOT EXISTS idx_threats_type ON threats(type);
  `);
}

// ---------------------------------------------------------------------------
// Unified API (identical behavior on both drivers)
// ---------------------------------------------------------------------------

export async function insertMessage({ platform, sender, content_type, content, image_path }) {
  if (USE_POSTGRES) {
    const rows = await pg`
      INSERT INTO messages (platform, sender, content_type, content, image_path)
      VALUES (${platform}, ${sender ?? null}, ${content_type}, ${content ?? null}, ${image_path ?? null})
      RETURNING id
    `;
    return rows[0].id;
  }
  const stmt = sqlite.prepare(
    'INSERT INTO messages (platform, sender, content_type, content, image_path) VALUES (?, ?, ?, ?, ?)'
  );
  return stmt.run(platform, sender ?? null, content_type, content ?? null, image_path ?? null).lastInsertRowid;
}

export async function updateVerdict(id, { verdict, risk_level, scam_type, confidence, explanation, advice, evidence }) {
  const evidenceJson = evidence ? JSON.stringify(evidence) : null;
  if (USE_POSTGRES) {
    await pg`
      UPDATE messages
      SET verdict = ${verdict}, risk_level = ${risk_level}, scam_type = ${scam_type},
          confidence = ${confidence}, explanation = ${explanation}, advice = ${advice},
          evidence = ${evidenceJson}
      WHERE id = ${id}
    `;
    return;
  }
  sqlite.prepare(`
    UPDATE messages
    SET verdict = ?, risk_level = ?, scam_type = ?, confidence = ?, explanation = ?, advice = ?, evidence = ?
    WHERE id = ?
  `).run(verdict, risk_level, scam_type, confidence, explanation, advice, evidenceJson, id);
}

export async function listMessages(limit = 100) {
  if (USE_POSTGRES) {
    return await pg`
      SELECT id, platform, sender, content_type, content, verdict, risk_level,
             scam_type, confidence, explanation, advice, evidence, created_at
      FROM messages ORDER BY id DESC LIMIT ${limit}
    `;
  }
  return sqlite.prepare(`
    SELECT id, platform, sender, content_type, content, verdict, risk_level,
           scam_type, confidence, explanation, advice, evidence, created_at
    FROM messages ORDER BY id DESC LIMIT ?
  `).all(limit);
}

export async function replaceThreats(threats) {
  if (USE_POSTGRES) {
    await pg`DELETE FROM threats`;
    // batch insert in chunks of 500
    for (let i = 0; i < threats.length; i += 500) {
      const chunk = threats.slice(i, i + 500);
      await pg`
        INSERT INTO threats (type, value, display_name, source, date_added)
        SELECT * FROM unnest(
          ${chunk.map((t) => t.type)}::text[],
          ${chunk.map((t) => t.value)}::text[],
          ${chunk.map((t) => t.display_name)}::text[],
          ${chunk.map((t) => t.source)}::text[],
          ${chunk.map((t) => t.date_added ?? null)}::text[]
        )
      `;
    }
    return;
  }
  const tx = sqlite.transaction((rows) => {
    sqlite.prepare('DELETE FROM threats').run();
    const stmt = sqlite.prepare(
      'INSERT INTO threats (type, value, display_name, source, date_added) VALUES (?, ?, ?, ?, ?)'
    );
    for (const t of rows) {
      stmt.run(t.type, t.value, t.display_name, t.source, t.date_added ?? null);
    }
  });
  tx(threats);
}

export async function lookupThreat(value) {
  if (USE_POSTGRES) {
    const rows = await pg`SELECT * FROM threats WHERE value = ${value} LIMIT 1`;
    return rows[0] ?? undefined;
  }
  return sqlite.prepare('SELECT * FROM threats WHERE value = ?').get(value);
}

export async function threatCounts() {
  if (USE_POSTGRES) {
    return await pg`SELECT source, COUNT(*) as count FROM threats GROUP BY source ORDER BY count DESC`;
  }
  return sqlite.prepare('SELECT source, COUNT(*) as count FROM threats GROUP BY source ORDER BY count DESC').all();
}

// Admin stats (was inline in routes/admin.js — moved here for driver parity)
export async function adminStats() {
  if (USE_POSTGRES) {
    const totalsRows = await pg`
      SELECT COUNT(*)::int as messages,
             COUNT(*) FILTER (WHERE verdict = 'SCAM')::int as scams,
             COUNT(*) FILTER (WHERE verdict = 'SUSPICIOUS')::int as suspicious
      FROM messages
    `;
    const users = await pg`
      SELECT sender, platform, COUNT(*)::int as checks,
             COUNT(*) FILTER (WHERE verdict IN ('SCAM','SUSPICIOUS'))::int as threats
      FROM messages
      WHERE platform IN ('whatsapp','telegram') AND sender IS NOT NULL
      GROUP BY sender, platform ORDER BY checks DESC
    `;
    const attempts = await pg`
      SELECT platform, COUNT(*)::int as count FROM messages GROUP BY platform
    `;
    const perDay = await pg`
      SELECT substring(created_at, 1, 10) as day,
             COUNT(*)::int as total,
             COUNT(*) FILTER (WHERE verdict IN ('SCAM','SUSPICIOUS'))::int as scams
      FROM messages GROUP BY day ORDER BY day DESC LIMIT 30
    `;
    return { totals: totalsRows[0], users, attempts, perDay };
  }
  const messages = sqlite.prepare('SELECT platform, sender, verdict, created_at FROM messages').all();
  const users = sqlite.prepare(`
    SELECT sender, platform, COUNT(*) as checks,
           SUM(CASE WHEN verdict IN ('SCAM','SUSPICIOUS') THEN 1 ELSE 0 END) as threats
    FROM messages
    WHERE platform IN ('whatsapp','telegram') AND sender IS NOT NULL
    GROUP BY sender, platform ORDER BY checks DESC
  `).all();
  const attempts = sqlite.prepare('SELECT platform, COUNT(*) as count FROM messages GROUP BY platform').all();
  const perDay = sqlite.prepare(`
    SELECT date(created_at) as day, COUNT(*) as total,
           SUM(CASE WHEN verdict IN ('SCAM','SUSPICIOUS') THEN 1 ELSE 0 END) as scams
    FROM messages GROUP BY day ORDER BY day DESC LIMIT 30
  `).all();
  return {
    totals: {
      messages: messages.length,
      scams: messages.filter((m) => m.verdict === 'SCAM').length,
      suspicious: messages.filter((m) => m.verdict === 'SUSPICIOUS').length,
    },
    users,
    attempts,
    perDay,
  };
}

// Per-user language preference (Telegram chat id -> 'bm'|'en'|'cn')
export async function ensureUserLangTable() {
  if (USE_POSTGRES) {
    await pg.unsafe(`
      CREATE TABLE IF NOT EXISTS user_langs (
        chat_id TEXT PRIMARY KEY,
        lang TEXT NOT NULL
      )
    `);
  } else {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS user_langs (
        chat_id TEXT PRIMARY KEY,
        lang TEXT NOT NULL
      )
    `);
  }
}

export async function setUserLang(chatId, lang) {
  await ensureUserLangTable();
  if (USE_POSTGRES) {
    await pg`
      INSERT INTO user_langs (chat_id, lang) VALUES (${chatId}, ${lang})
      ON CONFLICT (chat_id) DO UPDATE SET lang = ${lang}
    `;
    return;
  }
  sqlite.prepare(
    'INSERT INTO user_langs (chat_id, lang) VALUES (?, ?) ON CONFLICT(chat_id) DO UPDATE SET lang = ?'
  ).run(chatId, lang, lang);
}

export async function getUserLang(chatId) {
  await ensureUserLangTable();
  if (USE_POSTGRES) {
    const rows = await pg`SELECT lang FROM user_langs WHERE chat_id = ${chatId} LIMIT 1`;
    return rows[0]?.lang ?? null;
  }
  return sqlite.prepare('SELECT lang FROM user_langs WHERE chat_id = ?').get(chatId)?.lang ?? null;
}

// Global product language (single row) — set by the website toggle,
// read by the bots so ALL replies follow the same language.

export async function ensureSettingsTable() {
  if (USE_POSTGRES) {
    await pg.unsafe(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);
  } else {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);
  }
}

export async function setSetting(key, value) {
  await ensureSettingsTable();
  if (USE_POSTGRES) {
    await pg`
      INSERT INTO settings (key, value) VALUES (${key}, ${value})
      ON CONFLICT (key) DO UPDATE SET value = ${value}
    `;
    return;
  }
  sqlite.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?'
  ).run(key, value, value);
}

export async function getSetting(key, fallback = null) {
  await ensureSettingsTable();
  if (USE_POSTGRES) {
    const rows = await pg`SELECT value FROM settings WHERE key = ${key} LIMIT 1`;
    return rows[0]?.value ?? fallback;
  }
  return sqlite.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? fallback;
}

// Family-code system (Telegram channel only):
//   families:  code -> family group chat id (+ name)
//   chat_family: private chat id -> family code (linked members)
// WhatsApp keeps its own single alert-group routing (untouched).

export async function ensureFamilyTables() {
  if (USE_POSTGRES) {
    await pg.unsafe(`
      CREATE TABLE IF NOT EXISTS families (
        code TEXT PRIMARY KEY,
        group_chat_id TEXT NOT NULL,
        group_name TEXT,
        created_at TEXT NOT NULL DEFAULT (now()::text)
      );
      CREATE TABLE IF NOT EXISTS chat_family (
        chat_id TEXT PRIMARY KEY,
        code TEXT NOT NULL
      );
    `);
  } else {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS families (
        code TEXT PRIMARY KEY,
        group_chat_id TEXT NOT NULL,
        group_name TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS chat_family (
        chat_id TEXT PRIMARY KEY,
        code TEXT NOT NULL
      );
    `);
  }
}

export async function upsertFamily(code, groupChatId, groupName) {
  await ensureFamilyTables();
  if (USE_POSTGRES) {
    await pg`
      INSERT INTO families (code, group_chat_id, group_name) VALUES (${code}, ${groupChatId}, ${groupName ?? null})
      ON CONFLICT (code) DO UPDATE SET group_chat_id = ${groupChatId}, group_name = ${groupName ?? null}
    `;
    return;
  }
  sqlite.prepare(`
    INSERT INTO families (code, group_chat_id, group_name) VALUES (?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET group_chat_id = ?, group_name = ?
  `).run(code, groupChatId, groupName ?? null, groupChatId, groupName ?? null);
}

export async function getFamilyByCode(code) {
  await ensureFamilyTables();
  if (USE_POSTGRES) {
    const rows = await pg`SELECT * FROM families WHERE code = ${code} LIMIT 1`;
    return rows[0] ?? null;
  }
  return sqlite.prepare('SELECT * FROM families WHERE code = ?').get(code) ?? null;
}

export async function getFamilyByGroup(groupChatId) {
  await ensureFamilyTables();
  if (USE_POSTGRES) {
    const rows = await pg`SELECT * FROM families WHERE group_chat_id = ${groupChatId} ORDER BY created_at DESC LIMIT 1`;
    return rows[0] ?? null;
  }
  return sqlite.prepare('SELECT * FROM families WHERE group_chat_id = ? ORDER BY created_at DESC LIMIT 1').get(groupChatId) ?? null;
}

export async function linkChatToFamily(chatId, code) {
  await ensureFamilyTables();
  if (USE_POSTGRES) {
    await pg`
      INSERT INTO chat_family (chat_id, code) VALUES (${chatId}, ${code})
      ON CONFLICT (chat_id) DO UPDATE SET code = ${code}
    `;
    return;
  }
  sqlite.prepare(
    'INSERT INTO chat_family (chat_id, code) VALUES (?, ?) ON CONFLICT(chat_id) DO UPDATE SET code = ?'
  ).run(chatId, code, code);
}

export async function unlinkChat(chatId) {
  await ensureFamilyTables();
  if (USE_POSTGRES) {
    await pg`DELETE FROM chat_family WHERE chat_id = ${chatId}`;
    return;
  }
  sqlite.prepare('DELETE FROM chat_family WHERE chat_id = ?').run(chatId);
}

export async function getChatFamily(chatId) {
  await ensureFamilyTables();
  if (USE_POSTGRES) {
    const rows = await pg`
      SELECT f.* FROM chat_family cf JOIN families f ON f.code = cf.code
      WHERE cf.chat_id = ${chatId} LIMIT 1
    `;
    return rows[0] ?? null;
  }
  return sqlite.prepare(`
    SELECT f.* FROM chat_family cf JOIN families f ON f.code = cf.code
    WHERE cf.chat_id = ? LIMIT 1
  `).get(chatId) ?? null;
}

export async function getFamilyMembersCount(code) {
  await ensureFamilyTables();
  if (USE_POSTGRES) {
    const rows = await pg`SELECT COUNT(*)::int as count FROM chat_family WHERE code = ${code}`;
    return rows[0].count;
  }
  return sqlite.prepare('SELECT COUNT(*) as count FROM chat_family WHERE code = ?').get(code).count;
}

export function generateFamilyCode() {
  // FAM-XXXX: unambiguous uppercase alphanumerics
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FAM-${suffix}`;
}

export const dbMode = USE_POSTGRES ? 'postgres' : 'sqlite';
