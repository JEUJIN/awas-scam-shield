import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const POLL_MS = 5000

function PlainStat({ emoji, value, label, tone }) {
  const tones = {
    red: 'text-red-600',
    yellow: 'text-yellow-600',
    green: 'text-green-600',
    slate: 'text-slate-800',
  }
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
      <p className={`text-4xl font-extrabold ${tones[tone]}`}>{value}</p>
      <p className="mt-1 text-lg font-semibold text-slate-700">{emoji} {label}</p>
    </div>
  )
}

function App() {
  const [messages, setMessages] = useState([])
  const [error, setError] = useState(null)

  async function load() {
    try {
      const res = await fetch('/api/messages?limit=50')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setMessages(await res.json())
      setError(null)
    } catch (err) {
      setError(`Cannot reach AWAS (${err.message})`)
    }
  }

  useEffect(() => {
    load()
    const t = setInterval(load, POLL_MS)
    return () => clearInterval(t)
  }, [])

  const total = messages.length
  const scams = messages.filter((m) => m.verdict === 'SCAM').length
  const suspicious = messages.filter((m) => m.verdict === 'SUSPICIOUS').length

  const verdictLabel = (v) =>
    v === 'SCAM' ? '🔴 Danger — scam'
    : v === 'SUSPICIOUS' ? '🟡 Be careful'
    : v === 'SAFE' ? '🟢 Safe'
    : '🟡 Not sure — check with family'

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero — reassurance first */}
      <header className="bg-gradient-to-b from-emerald-50 to-slate-50 border-b border-slate-200">
        <div className="mx-auto max-w-3xl px-4 py-8">
          <div className="flex items-center gap-4">
            <span className="text-5xl" role="img" aria-label="AWAS shield">🛡️</span>
            <div>
              <h1 className="text-3xl font-extrabold text-slate-800">AWAS</h1>
              <p className="text-lg text-slate-600">Your family is protected from scams</p>
              <p className="text-sm text-slate-400">Updates automatically · Jom Bina Hackathon</p>
            </div>
            <Link
              to="/admin"
              className="ml-auto self-start rounded-full bg-slate-100 px-4 py-1.5 text-sm font-semibold text-slate-500 hover:bg-slate-200"
            >
              🔐 Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-lg text-red-700">
            {error}
          </div>
        )}

        {/* This week in plain words */}
        <section>
          <h2 className="mb-3 text-xl font-bold text-slate-800">This week</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <PlainStat emoji="📨" value={total} label="checked" tone="slate" />
            <PlainStat emoji="🚨" value={scams} label="scams caught" tone="red" />
            <PlainStat emoji="⚠️" value={suspicious} label="be careful" tone="yellow" />
            <PlainStat emoji="🛡️" value={scams + suspicious} label="blocked" tone="green" />
          </div>
          {total === 0 && !error && (
            <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-lg text-slate-500">
              No messages yet. Forward a suspicious message to the AWAS bot
              and it will appear here.
            </p>
          )}
        </section>

        {/* Recent messages — full content, plain language */}
        <section>
          <h2 className="mb-3 text-xl font-bold text-slate-800">Messages checked for your family</h2>
          <p className="mb-3 text-sm text-slate-500">
            Every message a family member sends to the AWAS bot is checked and shown here.
          </p>
          <div className="space-y-3">
            {messages.map((msg) => (
              <div key={msg.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold text-slate-800">{verdictLabel(msg.verdict)}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                    {msg.platform === 'whatsapp' ? 'WhatsApp' : msg.platform === 'telegram' ? 'Telegram' : 'Website'}
                  </span>
                  <span className="ml-auto text-xs text-slate-400">{msg.created_at?.slice(0, 16)}</span>
                </div>
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-base text-slate-700">
                  {msg.content_type === 'image' && '📷 '}
                  {msg.content ?? <span className="italic text-slate-400">(screenshot only)</span>}
                </p>
                {msg.explanation && (
                  <p className="mt-2 text-base text-slate-600"><span className="font-semibold">Why: </span>{msg.explanation}</p>
                )}
                {msg.advice && (
                  <p className="mt-1 text-base text-slate-600">👉 {msg.advice}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* One-gesture how-to */}
        <section className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-5">
          <h2 className="text-xl font-bold text-emerald-900">How your family uses AWAS</h2>
          <ol className="mt-3 list-decimal list-inside space-y-2 text-lg text-emerald-900">
            <li>See a suspicious message? <strong>Press and hold it</strong> in WhatsApp or Telegram.</li>
            <li><strong>Forward</strong> it to the AWAS bot.</li>
            <li>Wait a few seconds — AWAS replies:
              <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-sm font-semibold text-red-700">🔴 Danger</span>
              <span className="ml-1 rounded-full bg-yellow-100 px-2 py-0.5 text-sm font-semibold text-yellow-800">🟡 Be careful</span>
              <span className="ml-1 rounded-full bg-green-100 px-2 py-0.5 text-sm font-semibold text-green-700">🟢 Safe</span>
            </li>
          </ol>
          <p className="mt-3 text-base text-emerald-800">
            That's it. No app to install, nothing to learn. AWAS checks every message
            against official Malaysian scam lists and AI.
          </p>
        </section>

        <footer className="pt-2 text-center text-sm text-slate-400">
          AWAS · Anti-Scam Watch & Alert System · built for Jom Bina Hackathon
        </footer>
      </main>
    </div>
  )
}

export default App
