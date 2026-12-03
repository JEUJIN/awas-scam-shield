// Vertical stepper — editorial style matching the reference: numbered
// circles (dark for the accent), dashed connectors BETWEEN steps, and
// small-caps uppercase step text with generous letter-spacing.
export default function VerticalStepper({ steps, accent = 'emerald' }) {
  const accents = {
    emerald: { dot: 'bg-emerald-900 text-[#f7f1e6]', line: 'border-stone-400/70' },
    amber: { dot: 'bg-amber-700 text-white', line: 'border-stone-400/70' },
    sky: { dot: 'bg-sky-800 text-white', line: 'border-stone-400/70' },
  }
  const a = accents[accent] ?? accents.emerald

  return (
    <ol className="relative mt-4 space-y-5">
      {steps.map((step, i) => (
        <li key={i} className="relative flex items-start gap-4">
          {/* dashed connector between circles */}
          {i < steps.length - 1 && (
            <span
              className={`absolute left-5 top-11 h-[calc(100%-2rem)] w-0 border-l-2 border-dashed ${a.line}`}
              aria-hidden="true"
            />
          )}
          <span
            className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold shadow-sm ${a.dot}`}
          >
            {String(i + 1).padStart(2, '0')}
          </span>
          <p className="pt-2 text-base font-medium uppercase tracking-[0.12em] leading-relaxed text-stone-700">
            {step}
          </p>
        </li>
      ))}
    </ol>
  )
}
