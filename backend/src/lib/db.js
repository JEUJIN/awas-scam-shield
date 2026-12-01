import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Render mounts a persistent disk at /data; absolute DATABASE_PATH wins,
// otherwise relative paths resolve against the backend/ folder.
const dbPath = process.env.DATABASE_PATH
  ? path.isAbsolute(process.env.DATABASE_PATH)
    ? process.env.DATABASE_PATH
    : path.resolve(__dirname, '..', process.env.DATABASE_PATH)
  : path.join(__dirname, '..', '..', 'data', 'awas.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT NOT NULL,            -- 'whatsapp' | 'telegram'
    sender TEXT,                       -- platform user id / phone
    content_type TEXT NOT NULL,        -- 'text' | 'image'
    content TEXT,                      -- message text, or image caption/description
    image_path TEXT,                   -- local path when content_type='image'
    verdict TEXT,                      -- 'SCAM' | 'SUSPICIOUS' | 'SAFE' | 'UNCLEAR'
    risk_level TEXT,                   -- 'RED' | 'YELLOW' | 'GREEN'
    scam_type TEXT,                    -- e.g. 'fake-fine', 'bank-impersonation'
    confidence REAL,                   -- 0.0 - 1.0
    explanation TEXT,                  -- elderly-friendly Malay explanation
    advice TEXT,                       -- short actionable advice
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at DESC);
`);

export function insertMessage({ platform, sender, content_type, content, image_path }) {
  const stmt = db.prepare(`
    INSERT INTO messages (platform, sender, content_type, content, image_path)
    VALUES (?, ?, ?, ?, ?)
  `);
  const info = stmt.run(platform, sender ?? null, content_type, content ?? null, image_path ?? null);
  return info.lastInsertRowid;
}

export function updateVerdict(id, { verdict, risk_level, scam_type, confidence, explanation, advice }) {
  db.prepare(`
    UPDATE messages
    SET verdict = ?, risk_level = ?, scam_type = ?, confidence = ?, explanation = ?, advice = ?
    WHERE id = ?
  `).run(verdict, risk_level, scam_type, confidence, explanation, advice, id);
}

export function listMessages(limit = 100) {
  return db.prepare(`
    SELECT id, platform, sender, content_type, content, verdict, risk_level,
           scam_type, confidence, explanation, advice, created_at
    FROM messages
    ORDER BY id DESC
    LIMIT ?
  `).all(limit);
}
