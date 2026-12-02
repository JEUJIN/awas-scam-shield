// Admin endpoints: login (password from .env) + usage statistics.
// The password never leaves the server; the client only gets a signed
// session token valid for 24 hours.

import { Router } from 'express';
import crypto from 'node:crypto';
import { adminStats } from '../lib/db.js';

export const adminRouter = Router();

const SESSION_HOURS = 24;

function makeToken() {
  return crypto.randomBytes(32).toString('hex');
}

function signToken(token) {
  const secret = process.env.ADMIN_PASSWORD ?? 'unset';
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

// issued tokens: signed token → expiry (in-memory; restart logs everyone out)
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

adminRouter.get('/admin/stats', requireAuth, async (req, res) => {
  try {
    res.json(await adminStats());
  } catch (err) {
    console.error('admin stats error:', err.message);
    res.status(500).json({ error: 'stats failed' });
  }
});
