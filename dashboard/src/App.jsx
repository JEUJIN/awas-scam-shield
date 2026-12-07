import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { STRINGS } from './i18n.js'
import LanguageToggle from './LanguageToggle.jsx'
import TryPanel from './TryPanel.jsx'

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
  // Remember MY choice — refresh keeps the last chosen language until the
  // user toggles it. No default-detection, no server override on load.
  const [lang, setLang] = useState(() => localStorage.getItem('awas_lang') ?? 'en')
  const t = STRINGS[lang];

  // Toggle: save locally AND globally (bots follow this language too)
  async function changeLang(code) {
    localStorage.setItem('awas_lang', code)
    setLang(code)
    try {
      await fetch('/api/language', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang: code }),
      })
    } catch {
      /* offline — local choice still applies */
    }
  }

  async function load() {
    try {
      const res = await fetch('/api/messages?limit=8')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setMessages(await res.json())
      setError(null)
    } catch (err) {
      setError(`${t.errorReach} (${err.message})`)
    }
  }

  useEffect(() => {
    load()
    const t2 = setInterval(load, POLL_MS)
    return () => clearInterval(t2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const total = messages.length
  const history = messages.slice(0, 8) // latest 8 only
  const scams = messages.filter((m) => m.verdict === 'SCAM').length
  const suspicious = messages.filter((m) => m.verdict === 'SUSPICIOUS').length

  const verdictLabel = (v) =>
    v === 'SCAM' ? t.verdictScam
    : v === 'SUSPICIOUS' ? t.verdictSuspicious
    : v === 'SAFE' ? t.verdictSafe
    : t.verdictUnclear

  const platformLabel = (p) =>
    p === 'whatsapp' ? t.whatsapp : p === 'telegram' ? t.telegram : t.website

  return (
    <div className="min-h-screen bg-white">
      {/* Hero — reassurance first */}
      <header className="bg-white border-b border-slate-200">
        <div className="mx-auto max-w-3xl px-4 py-8">
          <div className="flex items-center gap-4">
            <span className="text-5xl" role="img" aria-label="AWAS shield">🛡️</span>
            <div>
              <h1 className="text-3xl font-extrabold text-slate-800">AWAS</h1>
              <p className="text-lg text-slate-600">{t.tagline}</p>
              <p className="text-sm text-slate-400">{t.autoRefresh}</p>
            </div>
            <div className="ml-auto flex items-center gap-2 self-start">
              <LanguageToggle lang={lang} onChange={changeLang} />
              <Link
                to="/admin"
                className="rounded-full bg-slate-100 px-4 py-1.5 text-sm font-semibold text-slate-500 hover:bg-slate-200"
              >
                🔐 {t.admin}
              </Link>
            </div>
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
          <h2 className="mb-3 text-xl font-bold text-slate-800">{t.thisWeek}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <PlainStat emoji="📨" value={total} label={t.checked} tone="slate" />
            <PlainStat emoji="🚨" value={scams} label={t.scamsCaught} tone="red" />
            <PlainStat emoji="⚠️" value={suspicious} label={t.beCareful} tone="yellow" />
            <PlainStat emoji="🛡️" value={scams + suspicious} label={t.blocked} tone="green" />
          </div>
        </section>

        {/* Quick checker — user feature */}
        <section>
          <h2 className="mb-3 text-xl font-bold text-slate-800">{t.webCheckTitle}</h2>
          <p className="mb-3 text-sm text-slate-500">{t.webCheckDesc}</p>
          <TryPanel />
        </section>

        {/* Family alerts setup */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-slate-800">{t.alertsTitle}</h2>
          <div className="flex flex-col sm:flex-row gap-5">
            <div className="flex-1">
              <p className="mt-2 text-base text-slate-600">{t.alertsDesc}</p>
              <ol className="mt-3 list-decimal list-inside space-y-1.5 text-lg text-slate-700">
                {t.alertsSteps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
              <p className="mt-2 text-sm text-slate-500">{t.alertsNote}</p>
            </div>
            <figure className="flex flex-col items-center justify-center sm:w-56 shrink-0">
              <img src="/bot-qr.jpg" alt="AWAS Telegram bot QR code" loading="lazy"
                   className="w-48 rounded-xl border border-slate-200" />
              <figcaption className="mt-2 text-sm text-slate-500 text-center">
                {t.qrCaption}<br />
                <a href="https://t.me/awas_scam_checker_bot" className="font-semibold text-slate-700 underline">@awas_scam_checker_bot</a>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* One-gesture how-to */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-slate-800">{t.howToTitle}</h2>
          <ol className="mt-3 list-decimal list-inside space-y-2 text-lg text-slate-700">
            <li>{t.howTo1}</li>
            <li><strong>{t.howTo2}</strong></li>
            <li>{t.howTo3}
              <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-sm font-semibold text-red-700">{t.verdictScam}</span>
              <span className="ml-1 rounded-full bg-yellow-100 px-2 py-0.5 text-sm font-semibold text-yellow-800">{t.verdictSuspicious}</span>
              <span className="ml-1 rounded-full bg-green-100 px-2 py-0.5 text-sm font-semibold text-green-700">{t.verdictSafe}</span>
            </li>
          </ol>
          <p className="mt-3 text-base text-slate-600">{t.howToEnd}</p>
        </section>

        {/* Setup guide with direct Telegram connect button */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-slate-800">{t.setupTitle}</h2>
          <p className="mt-1 text-sm text-slate-500">{t.setupSub}</p>

          {/* Telegram card — live */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-3xl">✈️</span>
              <div>
                <h3 className="text-lg font-bold text-slate-800">{t.telegramRecommended}</h3>
                <p className="text-sm text-slate-600">{t.telegramDesc}</p>
              </div>
              <a
                href="https://t.me/awas_scam_checker_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto rounded-xl bg-slate-800 px-5 py-2.5 text-base font-bold text-white shadow-sm hover:bg-slate-700"
              >
                {t.openTelegramBot}
              </a>
            </div>
            <details className="mt-3 text-base text-slate-700">
              <summary className="cursor-pointer font-semibold">{t.showSteps}</summary>
              <ol className="mt-2 list-decimal list-inside space-y-1.5 pl-1">
                {t.telegramSteps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
              <p className="mt-2 text-sm">{t.telegramTip}</p>
            </details>
          </div>

          {/* WhatsApp card — honest trial status */}
          <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-3xl">💬</span>
              <div>
                <h3 className="text-lg font-bold text-slate-700">{t.whatsappTitle}</h3>
                <p className="text-sm text-slate-600">{t.whatsappDesc}</p>
              </div>
            </div>
            <details className="mt-3 text-base text-slate-700">
              <summary className="cursor-pointer font-semibold">{t.showSteps}</summary>
              <ol className="mt-2 list-decimal list-inside space-y-1.5 pl-1">
                {t.whatsappSteps.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
              <p className="mt-2 text-sm">{t.whatsappNote}</p>
            </details>
          </div>
        </section>

        {/* Message history — at the bottom, scrollable, latest 8 only */}
        <section>
          <h2 className="mb-3 text-xl font-bold text-slate-800">{t.historyTitle}</h2>
          <p className="mb-3 text-sm text-slate-500">{t.historySub}</p>
          <div className="max-h-[62rem] space-y-3 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-slate-50/50 p-3">
            {total === 0 && !error && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-lg text-slate-500">
                {t.noMessages}
              </div>
            )}
            {history.map((msg) => (
              <div key={msg.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-bold text-slate-800">{verdictLabel(msg.verdict)}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                    {platformLabel(msg.platform)}
                  </span>
                  <span className="ml-auto text-xs text-slate-400">{msg.created_at?.slice(0, 16)}</span>
                </div>
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-base text-slate-700">
                  {msg.content_type === 'image' && '📷 '}
                  {msg.content ?? <span className="italic text-slate-400">{t.screenshotOnly}</span>}
                </p>
                {msg.explanation && (
                  <p className="mt-2 text-base text-slate-600"><span className="font-semibold">{t.why}</span>{msg.explanation}</p>
                )}
                {msg.advice && (
                  <p className="mt-1 text-base text-slate-600">👉 {msg.advice}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        <footer className="pt-2 text-center text-sm text-slate-400">
          {t.footer}
        </footer>
      </main>
    </div>
  )
}

export default App
