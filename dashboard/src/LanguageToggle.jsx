import { useState } from 'react';
import { LANGUAGES } from './i18n.js';

// Language toggle: 🇲🇾 BM / 🇬🇧 EN / 🇨🇳 中文 — persisted in localStorage.
export default function LanguageToggle({ lang, onChange }) {
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === lang) ?? LANGUAGES[1];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-200"
        aria-label="Change language"
        aria-expanded={open}
      >
        <span>{current.flag}</span>
        <span>{current.label}</span>
        <span className="text-xs text-slate-400">▼</span>
      </button>
      {open && (
        <div className="absolute right-0 z-10 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => {
                onChange(l.code);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 px-4 py-2 text-sm font-medium text-left hover:bg-slate-50 ${
                l.code === lang ? 'bg-emerald-50 text-emerald-700' : 'text-slate-700'
              }`}
            >
              <span>{l.flag}</span>
              <span>{l.label}</span>
              {l.code === lang && <span className="ml-auto text-emerald-600">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
