// Interactive demo: paste a suspicious message, get a live verdict from the
// same /analyze core the chat bots use — great for judges and first-time users.

import { useState } from 'react';

const RISK_BORDER = {
  RED: 'border-red-300 bg-red-50',
  YELLOW: 'border-yellow-300 bg-yellow-50',
  GREEN: 'border-green-300 bg-green-50',
};

const EMOJI = { SCAM: '🚨', SUSPICIOUS: '⚠️', SAFE: '✅', UNCLEAR: '❓' };

export default function TryPanel() {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function check() {
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch('/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim(), lang: localStorage.getItem('awas_lang') ?? 'en' }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setResult(await res.json());
    } catch (err) {
      setError(`Check failed (${err.message})`);
    } finally {
      setBusy(false);
    }
  }

  const samples = [
    'Tuan/Puan, anda ada denda JPJ RM300 yang belum dibayar. Bayar sebelum 5 petang hari ini atau kenderaan anda akan dirampas. Klik: bit.ly/jpj-bayar',
    'Nak, jangan lupa datang rumah sabtu ni. Tok buat kuih lapis dan nasi impit. Jumpa ya sayang!',
    'Good day, this is Officer Lim from Maybank. Your account has been suspended. Please provide your TAC code now.',
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-semibold text-slate-700">Try it yourself</h2>
      <p className="mt-1 text-xs text-slate-500">
        Paste any suspicious message — this uses the same AI core as the WhatsApp and Telegram bots.
      </p>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="Paste a suspicious message here…"
        className="mt-3 w-full resize-none rounded-lg border border-slate-300 p-2.5 text-sm focus:border-slate-500 focus:outline-none"
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={check}
          disabled={busy || !text.trim()}
          className="rounded-lg bg-slate-800 px-4 py-1.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {busy ? 'Checking…' : 'Check message'}
        </button>
        {samples.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setText(s)}
            className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
          >
            {i === 0 ? 'Example: JPJ fine scam' : i === 1 ? 'Example: family message' : 'Example: bank scam'}
          </button>
        ))}
      </div>

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {result && (
        <div className={`mt-3 rounded-lg border p-3 ${RISK_BORDER[result.risk_level] ?? RISK_BORDER.YELLOW}`}>
          <p className="text-sm font-bold text-slate-800">
            {EMOJI[result.verdict] ?? '❓'} {result.verdict}
            <span className="ml-2 text-xs font-medium text-slate-600">
              risk: {result.risk_level}
              {result.scam_type && ` · ${result.scam_type}`}
            </span>
          </p>
          <p className="mt-1.5 text-sm text-slate-700">{result.explanation}</p>
          <p className="mt-1 text-sm text-slate-700">👉 {result.advice}</p>
        </div>
      )}
    </div>
  );
}
