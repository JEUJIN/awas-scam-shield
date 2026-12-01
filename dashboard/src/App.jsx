import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import MessageCard from './MessageCard.jsx'
import VerdictChart from './VerdictChart.jsx'
import AccuracyPanel from './AccuracyPanel.jsx'
import TryPanel from './TryPanel.jsx'

const API_URL = import.meta.env.VITE_API_URL ?? '/api/messages';
const POLL_MS = 5000;

function StatCard({ label, value, tone }) {
  const tones = {
    red: 'text-red-600',
    yellow: 'text-yellow-600',
    green: 'text-green-600',
    slate: 'text-slate-700',
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tones[tone]}`}>{value}</p>
    </div>
  );
}

function App() {
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState(null);
  const [aiMode, setAiMode] = useState(null);

  async function load() {
    try {
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setMessages(await res.json());
      setError(null);
    } catch (err) {
      setError(`Cannot reach AWAS backend (${err.message})`);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    fetch('/health')
      .then((r) => r.json())
      .then((h) => setAiMode(h.ai))
      .catch(() => setAiMode('offline'));
  }, []);

  const total = messages.length;
  const scams = messages.filter((m) => m.verdict === 'SCAM').length;
  const suspicious = messages.filter((m) => m.verdict === 'SUSPICIOUS').length;
  const protectedCount = scams + suspicious;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-3xl px-4 py-5">
          <div className="flex items-center gap-3">
            <span className="text-3xl" role="img" aria-label="AWAS logo">🛡️</span>
            <div>
              <h1 className="text-xl font-bold text-slate-800">AWAS</h1>
              <p className="text-sm text-slate-500">Family Scam Shield — message log &amp; alerts</p>
            </div>
            {aiMode && (
              <span
                className={`ml-auto rounded-full px-3 py-1 text-xs font-semibold ${
                  aiMode === 'mock'
                    ? 'bg-yellow-100 text-yellow-800'
                    : 'bg-blue-100 text-blue-800'
                }`}
              >
                AI: {aiMode === 'mock' ? 'mock mode' : aiMode}
              </span>
            )}
            <Link
              to="/admin"
              title="Admin"
              className="ml-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200"
            >
              🔐 Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Messages checked" value={total} tone="slate" />
          <StatCard label="Scams caught" value={scams} tone="red" />
          <StatCard label="Suspicious" value={suspicious} tone="yellow" />
          <StatCard label="Threats blocked" value={protectedCount} tone="green" />
        </div>

        <VerdictChart messages={messages} />

        <TryPanel />

        <AccuracyPanel />

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Recent messages
          </h2>
          {total === 0 && !error && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No messages yet. Forward a suspicious message to the AWAS WhatsApp
              number and it will appear here within seconds.
            </div>
          )}
          {messages.map((msg) => (
            <MessageCard key={msg.id} msg={msg} />
          ))}
        </section>

        <footer className="pt-2 text-center text-xs text-slate-400">
          AWAS · Jom Bina Hackathon · Auto-refreshes every 5s
        </footer>
      </main>
    </div>
  );
}

export default App;
