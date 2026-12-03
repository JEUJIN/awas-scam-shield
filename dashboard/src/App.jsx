import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { STRINGS } from './i18n.js'
import LanguageToggle from './LanguageToggle.jsx'
import TryPanel from './TryPanel.jsx'
import Odometer from './Odometer.jsx'
import VerticalStepper from './VerticalStepper.jsx'

const POLL_MS = 5000

function PlainStat({ value, topLabel, label, tone, first }) {
  const tones = {
    red: 'text-red-800',
    yellow: 'text-amber-700',
    green: 'text-emerald-900',
    slate: 'text-stone-900',
  }
  return (
    <div className={`flex flex-col items-center px-3 py-2 ${first ? '' : 'border-l border-stone-300/70'}`}>
      <p className={`flex items-baseline gap-1.5 ${tones[tone]}`}>
        <span className="font-serif text-6xl font-bold leading-none tracking-tight">
          <Odometer value={value} />
        </span>
        <span className="font-serif text-sm font-semibold uppercase tracking-widest">{topLabel}</span>
      </p>
      <p className="mt-2 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-stone-500">
        {label}
      </p>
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
      const res = await fetch('/api/messages?limit=50')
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
    <div className="min-h-screen bg-slate-50">
      {/* Hero — reassurance first */}
      <header className="bg-gradient-to-b from-emerald-50 to-slate-50 border-b border-slate-200">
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

        {/* This week — editorial cream section */}
        <section className="rounded-3xl border border-stone-200 bg-[#f7f1e6] px-5 py-10 shadow-sm">
          <p className="text-center text-[11px] font-semibold uppercase tracking-[0.35em] text-stone-500">
            {t.thisWeekKicker}
          </p>
          <h2 className="mt-2 text-center font-serif text-5xl font-bold text-stone-900">
            {t.thisWeek}
          </h2>
          <p className="mt-3 text-center font-serif text-lg italic text-stone-600">
            {t.thisWeekSub}
          </p>

          {/* divider ornament */}
          <div className="mx-auto mt-6 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px w-24 bg-stone-400/70" />
            <span className="text-stone-500">✦</span>
            <span className="h-px w-24 bg-stone-400/70" />
          </div>

          <div className="mx-auto mt-8 flex max-w-2xl flex-col items-stretch justify-center divide-x divide-stone-300/60 sm:flex-row">
            <PlainStat first value={total} topLabel={t.checkedTop} label={t.checked} tone="slate" />
            <PlainStat value={scams} topLabel={t.scamsCaughtTop} label={t.scamsCaught} tone="red" />
            <PlainStat value={suspicious} topLabel={t.beCarefulTop} label={t.beCareful} tone="yellow" />
            <PlainStat value={scams + suspicious} topLabel={t.blockedTop} label={t.blocked} tone="green" />
          </div>

          {total === 0 && !error && (
            <p className="mx-auto mt-8 max-w-xl text-center text-base text-stone-500">
              {t.noMessages}
            </p>
          )}
        </section>

        {/* Quick checker — user feature */}
        <section>
          <h2 className="mb-3 text-xl font-bold text-slate-800">{t.webCheckTitle}</h2>
          <p className="mb-3 text-sm text-slate-500">{t.webCheckDesc}</p>
          <TryPanel />
        </section>

        {/* Family alerts setup */}
        <section className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-5">
          <h2 className="text-xl font-bold text-amber-900">{t.alertsTitle}</h2>
          <p className="mt-2 text-base text-amber-900">{t.alertsDesc}</p>
          <VerticalStepper
            accent="amber"
            steps={t.alertsSteps.map((s) => <>{s}</>)}
          />
          <p className="mt-2 text-sm text-amber-800">{t.alertsNote}</p>
        </section>

        {/* One-gesture how-to */}
        <section className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-5">
          <h2 className="text-xl font-bold text-emerald-900">{t.howToTitle}</h2>
          <VerticalStepper
            accent="emerald"
            steps={[
              <>{t.howTo1}</>,
              <><strong>{t.howTo2}</strong></>,
              <>
                {t.howTo3}
                <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-sm font-semibold text-red-700">{t.verdictScam}</span>
                <span className="ml-1 rounded-full bg-yellow-100 px-2 py-0.5 text-sm font-semibold text-yellow-800">{t.verdictSuspicious}</span>
                <span className="ml-1 rounded-full bg-green-100 px-2 py-0.5 text-sm font-semibold text-green-700">{t.verdictSafe}</span>
              </>,
            ]}
          />
          <p className="mt-3 text-base text-emerald-800">{t.howToEnd}</p>
        </section>

        {/* Setup guide with direct Telegram connect button */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-bold text-slate-800">{t.setupTitle}</h2>
          <p className="mt-1 text-sm text-slate-500">{t.setupSub}</p>

          {/* Telegram card — live */}
          <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-3xl">✈️</span>
              <div>
                <h3 className="text-lg font-bold text-sky-900">{t.telegramRecommended}</h3>
                <p className="text-sm text-sky-800">{t.telegramDesc}</p>
              </div>
              <a
                href="https://t.me/awas_scam_checker_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto rounded-xl bg-sky-500 px-5 py-2.5 text-base font-bold text-white shadow-sm hover:bg-sky-600"
              >
                {t.openTelegramBot}
              </a>
            </div>
            <details className="mt-3 text-base text-sky-900">
              <summary className="cursor-pointer font-semibold">{t.showSteps}</summary>
              <VerticalStepper
                accent="sky"
                steps={t.telegramSteps.map((s) => <>{s}</>)}
              />
              <p className="mt-2 text-sm">{t.telegramTip}</p>
            </details>
          </div>

          {/* WhatsApp card — honest trial status */}
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-3xl">💬</span>
              <div>
                <h3 className="text-lg font-bold text-slate-700">{t.whatsappTitle}</h3>
                <p className="text-sm text-slate-600">{t.whatsappDesc}</p>
              </div>
            </div>
            <details className="mt-3 text-base text-slate-700">
              <summary className="cursor-pointer font-semibold">{t.showSteps}</summary>
              <VerticalStepper
                accent="amber"
                steps={t.whatsappSteps.map((s) => <>{s}</>)}
              />
              <p className="mt-2 text-sm">{t.whatsappNote}</p>
            </details>
          </div>
        </section>

        {/* Message history — at the bottom */}
        <section>
          <h2 className="mb-3 text-xl font-bold text-slate-800">{t.historyTitle}</h2>
          <p className="mb-3 text-sm text-slate-500">{t.historySub}</p>
          <div className="space-y-3">
            {total === 0 && !error && (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-lg text-slate-500">
                {t.noMessages}
              </div>
            )}
            {messages.map((msg) => (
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
