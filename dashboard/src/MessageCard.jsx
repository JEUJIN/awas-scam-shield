const RISK_STYLES = {
  RED: {
    badge: 'bg-red-100 text-red-800 border-red-200',
    dot: 'bg-red-500',
    label: 'High risk',
  },
  YELLOW: {
    badge: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    dot: 'bg-yellow-500',
    label: 'Caution',
  },
  GREEN: {
    badge: 'bg-green-100 text-green-800 border-green-200',
    dot: 'bg-green-500',
    label: 'Safe',
  },
};

const VERDICT_EMOJI = {
  SCAM: '🚨',
  SUSPICIOUS: '⚠️',
  SAFE: '✅',
  UNCLEAR: '❓',
};

const PLATFORM_LABEL = {
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
};

export default function MessageCard({ msg }) {
  const risk = RISK_STYLES[msg.risk_level] ?? RISK_STYLES.YELLOW;
  const emoji = VERDICT_EMOJI[msg.verdict] ?? '❓';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${risk.badge}`}>
          <span className={`h-2 w-2 rounded-full ${risk.dot}`} />
          {emoji} {msg.verdict}
        </span>
        {msg.scam_type && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {msg.scam_type}
          </span>
        )}
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
          {PLATFORM_LABEL[msg.platform] ?? msg.platform}
        </span>
        <span className="ml-auto text-xs text-slate-400">
          {msg.created_at}
        </span>
      </div>

      <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
        {msg.content_type === 'image' && (
          <span className="mr-1" aria-label="screenshot">📷</span>
        )}
        {msg.content ?? <span className="italic text-slate-400">(screenshot only)</span>}
      </p>

      <div className="mt-3 space-y-1.5 text-sm">
        {msg.explanation && (
          <p className="text-slate-600">
            <span className="font-semibold text-slate-700">Why: </span>
            {msg.explanation}
          </p>
        )}
        {(() => {
          let evidence = [];
          try {
            evidence = msg.evidence ? JSON.parse(msg.evidence) : [];
          } catch {
            evidence = [];
          }
          return evidence.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {evidence.map((e, i) => (
                <span
                  key={i}
                  className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                  title={e}
                >
                  ⚠️ {e.length > 40 ? `${e.slice(0, 40)}…` : e}
                </span>
              ))}
            </div>
          ) : null;
        })()}
        {msg.advice && (
          <p className="text-slate-600">
            <span className="font-semibold text-slate-700">Advice: </span>
            👉 {msg.advice}
          </p>
        )}
      </div>
    </div>
  );
}
