import { useEffect, useRef, useState } from 'react'

import { usePrefersReducedMotion } from './usePrefersReducedMotion'

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

/**
 * Smoothly interpolates towards `target`, re-animating whenever it changes.
 * Returns the target immediately when the user prefers reduced motion.
 */
export function useCountUp(target: number, duration = 900, decimals = 0): number {
  const reduced = usePrefersReducedMotion()
  const [value, setValue] = useState(reduced ? target : 0)
  const fromRef = useRef(reduced ? target : 0)
  const frameRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (reduced) {
      fromRef.current = target
      setValue(target)
      return
    }

    const from = fromRef.current
    const delta = target - from
    if (delta === 0) return

    const start = performance.now()
    const factor = 10 ** decimals

    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1)
      const next = from + delta * easeOut(t)
      const rounded = Math.round(next * factor) / factor
      setValue(rounded)
      fromRef.current = rounded
      if (t < 1) {
        frameRef.current = requestAnimationFrame(tick)
      } else {
        fromRef.current = target
        setValue(target)
      }
    }

    frameRef.current = requestAnimationFrame(tick)
    return () => {
      if (frameRef.current !== undefined) cancelAnimationFrame(frameRef.current)
    }
  }, [target, duration, decimals, reduced])

  return value
}
