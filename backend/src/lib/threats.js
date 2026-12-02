// Layer 1: extract identifiers from a message and match them against the
// threats table. A hit is instant RED with cited evidence; a miss means
// nothing (this layer may only escalate, never clear).

import { lookupThreat } from './db.js';

// Extract URLs and bare domains from message text
export function extractUrls(text) {
  const t = text ?? '';
  const urls = [];
  const withScheme = t.match(/https?:\/\/[^\s"'<>)]+/gi) ?? [];
  for (const u of withScheme) {
    try {
      urls.push(new URL(u).hostname.replace(/^www\./, '').toLowerCase());
    } catch {
      /* malformed — skip */
    }
  }
  const bare = t.match(/\b((?:[a-z0-9-]+\.)+[a-z]{2,})\b/gi) ?? [];
  for (const d of bare) {
    const domain = d.toLowerCase().replace(/^www\./, '');
    // skip pure numbers (IPs) and common non-site words that look like domains
    if (!/^\d+\.\d+\.\d+\.\d+$/.test(domain)) urls.push(domain);
  }
  return [...new Set(urls)];
}

// Extract Malaysian-format phone numbers (10-13 digits, maybe with + or spaces)
export function extractPhones(text) {
  const t = text ?? '';
  const matches = t.match(/(\+?6?01\d[-\s]?\d{3,4}[-\s]?\d{4})|\b0\d{8,11}\b/g) ?? [];
  return [...new Set(matches.map((p) => p.replace(/\D/g, '')))].filter((p) => p.length >= 9 && p.length <= 13);
}

// Extract candidate bank account numbers (10-16 digits, possibly written
// with spaces/dashes like "1624 1234 5678"). Only collapse separators
// BETWEEN digits so word boundaries stay intact.
export function extractBankAccounts(text) {
  const t = (text ?? '').replace(/(?<=\d)[-\s]+(?=\d)/g, '');
  const matches = t.match(/\b\d{10,16}\b/g) ?? [];
  return [...new Set(matches)];
}

// Candidate entity-name n-grams from the message to check against list names.
// Scam messages often say "dari IGOFX" / "MEXC Global account..." — we test
// 1-3 word windows so multi-word names can match.
export function extractNameCandidates(text) {
  const words = (text ?? '')
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`'~()?"]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  const candidates = new Set(words);
  for (let i = 0; i < words.length - 1; i++) {
    candidates.add(`${words[i]} ${words[i + 1]}`);
    if (i < words.length - 2) {
      candidates.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
    }
  }
  return [...candidates];
}

const normalizeName = (name) =>
  name
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`'~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Layer 1 lookup (async — DB may be Postgres in production).
 * Returns evidence string[] — empty when no listed identifier is present.
 * Only exact matches against normalized list values count — no fuzzy
 * guessing, because a false "listed" claim would be a false accusation.
 */
export async function checkKnownThreats(text) {
  const evidence = [];

  for (const url of extractUrls(text)) {
    const threat = await lookupThreat(url);
    if (threat) {
      evidence.push(`"${url}" matches ${threat.display_name} on the ${threat.source}`);
    }
  }

  for (const phone of extractPhones(text)) {
    const threat = await lookupThreat(phone);
    if (threat) {
      evidence.push(`phone number ${phone} is linked to ${threat.display_name} on the ${threat.source}`);
    }
  }

  for (const account of extractBankAccounts(text)) {
    const threat = await lookupThreat(account);
    if (threat) {
      evidence.push(`account number ${account} is linked to ${threat.display_name} on the ${threat.source}`);
    }
  }

  // Entity names: single words must be >= 5 chars (to skip "join", "the");
  // multi-word candidates always qualify.
  for (const candidate of extractNameCandidates(text)) {
    if (candidate.includes(' ') || candidate.length >= 5) {
      const threat = await lookupThreat(normalizeName(candidate));
      if (threat) {
        evidence.push(`"${threat.display_name}" is on the ${threat.source}`);
      }
    }
  }

  return evidence.length > 0 ? { hit: true, evidence } : { hit: false, evidence: [] };
}
