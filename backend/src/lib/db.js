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
    platform TEXT NOT NULL,            -- 'whatsapp' | 'telegram' | 'web'
    sender TEXT,                       -- platform user id / phone
    content_type TEXT NOT NULL,        -- 'text' | 'image'
    content TEXT,                      -- message text, or image caption/description
    image_path TEXT,                   -- local path when content_type='image'
    verdict TEXT,                      -- 'SCAM' | 'SUSPICIOUS' | 'SAFE' | 'UNCLEAR'
    risk_level TEXT,                   -- 'RED' | 'YELLOW' | 'GREEN'
    scam_type TEXT,                    -- e.g. 'fake-fine', 'bank-impersonation'
    confidence REAL,                   -- 0.0 - 1.0
    explanation TEXT,                  -- elderly-friendly explanation
    advice TEXT,                       -- short actionable advice
    evidence TEXT,                     -- JSON array of evidence strings
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at DESC);

  -- Layer 1 known-threat lookup table (seeded from official lists)
  CREATE TABLE IF NOT EXISTS threats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,                -- 'entity' | 'domain' | 'phone' | 'email' | 'bank_account'
    value TEXT NOT NULL,               -- normalized identifier (lowercase entity name, domain, digits)
    display_name TEXT,                 -- original name for evidence display
    source TEXT NOT NULL,              -- e.g. 'SC Investor Alert List (via OpenSanctions)'
    date_added TEXT                    -- when the source listed it, if known
  );

  CREATE INDEX IF NOT EXISTS idx_threats_value ON threats(value);
  CREATE INDEX IF NOT EXISTS idx_threats_type ON threats(type);
`);

// Migration: add evidence column to pre-existing messages tables
try {
  db.prepare('ALTER TABLE messages ADD COLUMN evidence TEXT').run();
} catch (err) {
  if (!/duplicate column name/i.test(err.message)) throw err;
}

export function insertMessage({ platform, sender, content_type, content, image_path }) {
  const stmt = db.prepare(`
    INSERT INTO messages (platform, sender, content_type, content, image_path)
    VALUES (?, ?, ?, ?, ?)
  `);
  const info = stmt.run(platform, sender ?? null, content_type, content ?? null, image_path ?? null);
  return info.lastInsertRowid;
}

export function updateVerdict(id, { verdict, risk_level, scam_type, confidence, explanation, advice, evidence }) {
  db.prepare(`
    UPDATE messages
    SET verdict = ?, risk_level = ?, scam_type = ?, confidence = ?, explanation = ?, advice = ?, evidence = ?
    WHERE id = ?
  `).run(
    verdict,
    risk_level,
    scam_type,
    confidence,
    explanation,
    advice,
    evidence ? JSON.stringify(evidence) : null,
    id
  );
}

export function listMessages(limit = 100) {
  return db.prepare(`
    SELECT id, platform, sender, content_type, content, verdict, risk_level,
           scam_type, confidence, explanation, advice, evidence, created_at
    FROM messages
    ORDER BY id DESC
    LIMIT ?
  `).all(limit);
}

// --- Layer 1: known-threat lookups ---

export function replaceThreats(threats) {
  const tx = db.transaction((rows) => {
    db.prepare('DELETE FROM threats').run();
    const stmt = db.prepare(
      'INSERT INTO threats (type, value, display_name, source, date_added) VALUES (?, ?, ?, ?, ?)'
    );
    for (const t of rows) {
      stmt.run(t.type, t.value, t.display_name, t.source, t.date_added ?? null);
    }
  });
  tx(threats);
}

export function lookupThreat(value) {
  return db.prepare('SELECT * FROM threats WHERE value = ?').get(value);
}

export function threatCounts() {
  return db.prepare(`
    SELECT source, COUNT(*) as count FROM threats GROUP BY source ORDER BY count DESC
  `).all();
}
