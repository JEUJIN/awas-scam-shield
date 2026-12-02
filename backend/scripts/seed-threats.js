// Seeds the Layer 1 threats table from downloaded OpenSanctions CSV snapshots:
//   SC Investor Alert List   (data/threats/sc_investor_alert.csv)
//   BNM Consumer Alert List  (data/threats/bnm_consumer_alert.csv)
//
// Run: node scripts/seed-threats.js
// The CSVs are one-time snapshots; re-download from opensanctions.org to refresh
// (never a runtime dependency — the app reads only from the database, SQLite locally or Postgres on Neon).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { replaceThreats, threatCounts } from '../src/lib/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data', 'threats');

const SOURCES = [
  {
    file: 'sc_investor_alert.csv',
    source: 'SC Investor Alert List (via OpenSanctions)',
  },
  {
    file: 'bnm_consumer_alert.csv',
    source: 'BNM Financial Consumer Alert List (via OpenSanctions)',
  },
];

// Minimal CSV parser for the OpenSanctions simple format
// (quoted fields, commas inside quotes, no embedded newlines in practice).
function parseCsv(text) {
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  const header = splitLine(lines[0]).map((h) => h.replace(/^"|"$/g, ''));
  return lines.slice(1).map((line) => {
    const cells = splitLine(line).map((c) => c.replace(/^"|"$/g, ''));
    const row = {};
    header.forEach((h, i) => (row[h] = cells[i] ?? ''));
    return row;
  });
}

function splitLine(line) {
  const cells = [];
  let cur = '';
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) {
      cells.push(cur);
      cur = '';
    } else cur += ch;
  }
  cells.push(cur);
  return cells;
}

// Normalize an entity name for exact matching:
// lowercase, collapse whitespace/punctuation variants.
function normalizeName(name) {
  return name
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`'~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Domains/URLs often appear inside name/alias fields of these lists
// (e.g. "www.igofx.com"); extract anything that looks like a domain.
function extractDomains(name) {
  const matches = name.toLowerCase().match(/\b((?:[a-z0-9-]+\.)+[a-z]{2,})\b/g) ?? [];
  return matches
    .filter((d) => !d.replace(/\./g, '').match(/^\d+$/)) // drop pure IPs-ish
    .map((d) => d.replace(/^www\./, ''));
}

const threats = [];
let seen = new Set();

for (const { file, source } of SOURCES) {
  const filePath = path.join(DATA_DIR, file);
  if (!fs.existsSync(filePath)) {
    console.error(`Missing ${filePath} — skipping (download from opensanctions.org)`);
    continue;
  }
  const rows = parseCsv(fs.readFileSync(filePath, 'utf-8'));
  let added = 0;

  for (const row of rows) {
    const name = (row.name ?? '').trim();
    if (!name) continue;
    const dateAdded = row.first_seen ? row.first_seen.slice(0, 10) : null;

    // entity-name entry
    const value = normalizeName(name);
    if (value.length > 1 && !seen.has(value)) {
      seen.add(value);
      threats.push({ type: 'entity', value, display_name: name, source, date_added: dateAdded });
      added++;
    }

    // domain entries derived from the name/aliases (scam site URLs)
    const aliasText = `${name} ${row.aliases ?? ''}`;
    for (const domain of extractDomains(aliasText)) {
      if (!seen.has(domain)) {
        seen.add(domain);
        threats.push({ type: 'domain', value: domain, display_name: name, source, date_added: dateAdded });
        added++;
      }
    }

    // phone entries
    const phones = (row.phones ?? '').split(';').map((p) => p.replace(/\D/g, '')).filter((p) => p.length >= 8);
    for (const phone of phones) {
      if (!seen.has(phone)) {
        seen.add(phone);
        threats.push({ type: 'phone', value: phone, display_name: name, source, date_added: dateAdded });
        added++;
      }
    }

    // email entries
    const emails = (row.emails ?? '').split(';').map((e) => e.trim().toLowerCase()).filter(Boolean);
    for (const email of emails) {
      if (!seen.has(email)) {
        seen.add(email);
        threats.push({ type: 'email', value: email, display_name: name, source, date_added: dateAdded });
        added++;
      }
    }
  }
  console.log(`${source}: ${rows.length} rows → ${added} identifiers`);
}

await replaceThreats(threats);
console.log(`\nTotal identifiers in threats table: ${threats.length}`);
console.table(await threatCounts());
process.exit(0);
