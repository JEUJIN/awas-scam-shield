// Admin endpoints: login (password from .env) + usage statistics.
// The password never leaves the server; the client only gets a signed
// session token valid for 24 hours.

import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../lib/db.js';

export const adminRouter = Router();

const SESSION_HOURS = 24;

function makeToken() {
  return crypto.randomBytes(32).toString('hex');
}

function signToken(token) {
  const secret = process.env.ADMIN_PASSWORD ?? 'unset';
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

// issued tokens: token → expiry (in-memory; restart logs everyone out)
const sessions = new Map();

function issueSession() {
  const token = makeToken();
  sessions.set(signToken(token), Date.now() + SESSION_HOURS * 3600 * 1000);
  return token;
}

function validSession(token) {
  if (!token) return false;
  const sig = signToken(token);
  const expiry = sessions.get(sig);
  if (!expiry) return false;
  if (Date.now() > expiry) {
    sessions.delete(sig);
    return false;
  }
  return true;
}

function requireAuth(req, res, next) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  if (!process.env.ADMIN_PASSWORD) {
    return res.status(503).json({ error: 'Admin login disabled — set ADMIN_PASSWORD in .env' });
  }
  if (!validSession(token)) {
    return res.status(401).json({ error: 'Not authorized' });
  }
  next();
}

adminRouter.post('/admin/login', (req, res) => {
  if (!process.env.ADMIN_PASSWORD) {
    return res.status(503).json({ error: 'Admin login disabled — set ADMIN_PASSWORD in .env' });
  }
  const { password } = req.body ?? {};
  // constant-time-ish compare to avoid trivial timing leaks
  const a = Buffer.from(String(password ?? ''));
  const b = Buffer.from(process.env.ADMIN_PASSWORD);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Wrong password' });
  }
  res.json({ token: issueSession(), expiresInHours: SESSION_HOURS });
});

adminRouter.post('/admin/logout', (req, res) => {
  const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
  sessions.delete(signToken(token));
  res.json({ ok: true });
});

// --- Protected stats ---

adminRouter.get('/admin/stats', requireAuth, (req, res) => {
  const messages = db.prepare(`SELECT platform, sender, verdict, created_at FROM messages`).all();

  // 1. Which users / phone numbers used the bots
  const users = db.prepare(`
    SELECT sender, platform,
           COUNT(*) as checks,
           SUM(CASE WHEN verdict IN ('SCAM','SUSPICIOUS') THEN 1 ELSE 0 END) as threats
    FROM messages
    WHERE platform IN ('whatsapp','telegram') AND sender IS NOT NULL
    GROUP BY sender, platform
    ORDER BY checks DESC
  `).all();

  // 2. Attempts by channel (web / whatsapp / telegram)
  const attempts = db.prepare(`
    SELECT platform, COUNT(*) as count
    FROM messages
    GROUP BY platform
  `).all();

  // 3. Scam messages detected per day (SCAM or SUSPICIOUS)
  const perDay = db.prepare(`
    SELECT date(created_at) as day,
           COUNT(*) as total,
           SUM(CASE WHEN verdict IN ('SCAM','SUSPICIOUS') THEN 1 ELSE 0 END) as scams
    FROM messages
    GROUP BY day
    ORDER BY day DESC
    LIMIT 30
  `).all();

  res.json({
    totals: {
      messages: messages.length,
      scams: messages.filter((m) => m.verdict === 'SCAM').length,
      suspicious: messages.filter((m) => m.verdict === 'SUSPICIOUS').length,
    },
    users,
    attempts,
    perDay,
  });
});
