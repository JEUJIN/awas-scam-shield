// Vertical stepper: numbered timeline with a connecting line, used for
// setup/how-to instructions. Kinder to read than flat ordered lists.
export default function VerticalStepper({ steps, accent = 'emerald' }) {
  const accents = {
    emerald: { dot: 'bg-emerald-500 text-white', line: 'bg-emerald-200' },
    amber: { dot: 'bg-amber-500 text-white', line: 'bg-amber-200' },
    sky: { dot: 'bg-sky-500 text-white', line: 'bg-sky-200' },
  }
  const a = accents[accent] ?? accents.emerald

  return (
    <ol className="relative mt-3 space-y-4">
      {steps.map((step, i) => (
        <li key={i} className="relative flex gap-4">
          {/* connector line between dots */}
          {i < steps.length - 1 && (
            <span
              className={`absolute left-5 top-10 h-[calc(100%-1.75rem)] w-0.5 ${a.line}`}
              aria-hidden="true"
            />
          )}
          <span
            className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold shadow-sm ${a.dot}`}
          >
            {i + 1}
          </span>
          <div className="pt-1.5 text-base leading-relaxed">{step}</div>
        </li>
      ))}
    </ol>
  )
}
