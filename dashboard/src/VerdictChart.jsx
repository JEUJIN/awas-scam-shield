// Simple CSS-bar chart of verdict distribution — no chart library needed.
const VERDICT_BARS = [
  { key: 'SCAM', label: '🚨 Scam', class: 'bg-red-500' },
  { key: 'SUSPICIOUS', label: '⚠️ Suspicious', class: 'bg-yellow-500' },
  { key: 'UNCLEAR', label: '❓ Unclear', class: 'bg-slate-400' },
  { key: 'SAFE', label: '✅ Safe', class: 'bg-green-500' },
];

export default function VerdictChart({ messages }) {
  const counts = VERDICT_BARS.map(({ key, label, class: cls }) => ({
    key,
    label,
    class: cls,
    count: messages.filter((m) => m.verdict === key).length,
  }));
  const max = Math.max(1, ...counts.map((c) => c.count));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-semibold text-slate-700">Verdict breakdown</h2>
      <div className="mt-3 space-y-2">
        {counts.map(({ key, label, class: cls, count }) => (
          <div key={key} className="flex items-center gap-3">
            <span className="w-28 shrink-0 text-xs font-medium text-slate-600">{label}</span>
            <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${cls}`}
                style={{ width: `${(count / max) * 100}%` }}
              />
            </div>
            <span className="w-6 shrink-0 text-right text-xs font-semibold text-slate-700">
              {count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
