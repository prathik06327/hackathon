import { useMemo } from 'react'

import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

/**
 * Ambient network backdrop: a faint grid, two soft radial glows and a small set
 * of slowly drifting nodes. Purely decorative and hidden from assistive tech.
 * With reduced motion the same scene renders without any animation.
 */
export function AnimatedBackground() {
  const reduced = usePrefersReducedMotion()

  const particles = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => {
        // Deterministic pseudo-random placement so the scene is stable across renders.
        const a = Math.sin(i * 12.9898) * 43758.5453
        const b = Math.sin(i * 78.233) * 12345.6789
        return {
          x: Math.abs(a % 100),
          y: Math.abs(b % 100),
          r: 0.8 + Math.abs((a * 3) % 1.4),
          delay: (i % 9) * 0.7,
        }
      }),
    [],
  )

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-base" />

      {/* Grid */}
      <div
        className="absolute inset-[-10%] opacity-[0.35]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(34,211,238,0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.055) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse at 50% 40%, black 20%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 40%, black 20%, transparent 78%)',
        }}
      />

      {/* Edge glows */}
      <div className="absolute -left-40 top-[-15%] h-[42rem] w-[42rem] rounded-full bg-accent/[0.055] blur-[130px]" />
      <div className="absolute -right-52 bottom-[-25%] h-[46rem] w-[46rem] rounded-full bg-info/[0.045] blur-[150px]" />

      {/* Drifting network nodes */}
      <svg
        className={reduced ? 'absolute inset-0 h-full w-full' : 'anim-drift absolute inset-0 h-full w-full'}
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        {particles.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={p.r / 6}
            fill="rgba(34,211,238,0.5)"
            className={reduced ? undefined : 'anim-breathe'}
            style={reduced ? undefined : { animationDelay: `${p.delay}s` }}
          />
        ))}
      </svg>

      {/* Vignette keeps the content column readable over the scene */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,transparent_35%,rgba(4,6,11,0.75)_100%)]" />
    </div>
  )
}
