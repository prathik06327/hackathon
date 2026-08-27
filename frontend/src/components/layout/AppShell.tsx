import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'

import { ToastStack } from '@/components/common/ToastStack'
import { AnimatedBackground } from '@/components/layout/AnimatedBackground'
import { TopBar } from '@/components/layout/TopBar'
import { Sidebar } from '@/components/navigation/Sidebar'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useAppState } from '@/state/appState'

export function AppShell({ children }: { children: ReactNode }) {
  const { page } = useAppState()
  const reduced = usePrefersReducedMotion()
  const [menuOpen, setMenuOpen] = useState(false)

  // Close the mobile drawer whenever navigation happens.
  useEffect(() => setMenuOpen(false), [page])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className="relative min-h-screen">
      <AnimatedBackground />

      <a
        href="#page-scroll"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-200 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-void"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[272px] border-r border-line lg:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-80 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 cursor-default bg-void/75 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] border-r border-line-strong bg-surface shadow-2xl shadow-black/70">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-3 z-10 rounded-lg border border-line p-1.5 text-ink-dim transition hover:text-ink"
            >
              <X size={15} aria-hidden="true" />
            </button>
            <Sidebar />
          </div>
        </div>
      )}

      <div className="relative z-10 lg:pl-[272px]">
        <TopBar onOpenMenu={() => setMenuOpen(true)} />
        <main id="page-scroll" className="px-4 pb-16 pt-6 lg:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={page}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <ToastStack />
    </div>
  )
}
