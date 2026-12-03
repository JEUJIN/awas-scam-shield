import { useEffect, useRef, useState } from 'react'

// Odometer-style count-up: animates from the previous value to the new one
// whenever `value` changes (e.g. a new scam gets logged while someone is
// watching the dashboard).
export default function Odometer({ value, duration = 900 }) {
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(value)
  const rafRef = useRef(null)

  useEffect(() => {
    const from = Number(prevRef.current) || 0
    const to = Number(value) || 0
    prevRef.current = value
    if (from === to) return

    const start = performance.now()
    cancelAnimationFrame(rafRef.current)

    function tick(now) {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      // easeOutCubic: fast start, gentle landing
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(from + (to - from) * eased))
      if (progress < 1) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)

    return () => cancelAnimationFrame(rafRef.current)
  }, [value, duration])

  return <span>{display}</span>
}
