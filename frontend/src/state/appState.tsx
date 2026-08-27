import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { DEFAULT_ENTRY_POINT_IDS } from '@/data/entryPoints'
import { HARDENING_ACTIONS } from '@/data/hardeningActions'
import { MODEL } from '@/data/model'
import {
  combineEffects,
  computeSurface,
  rankActions,
  selectWithinBudget,
  type AttackSurface,
  type CombinedEffect,
} from '@/lib/scoring'
import type { ScoredAction } from '@/types'

export type PageId =
  | 'overview'
  | 'graph'
  | 'assets'
  | 'paths'
  | 'hardening'
  | 'vulnerabilities'
  | 'whatif'
  | 'methodology'

export interface Toast {
  id: number
  title: string
  body?: string
  tone: 'success' | 'info' | 'warn'
}

interface AppStateValue {
  page: PageId
  navigate: (page: PageId, options?: { focusAction?: string }) => void

  entryPointIds: string[]
  toggleEntryPoint: (id: string) => void
  setEntryPoints: (ids: string[]) => void

  budget: number
  setBudget: (value: number) => void

  surface: AttackSurface
  ranked: ScoredAction[]
  selectedActions: ScoredAction[]
  combined: CombinedEffect

  focusedActionId: string | null
  setFocusedActionId: (id: string | null) => void

  toasts: Toast[]
  pushToast: (toast: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void

  deployed: boolean
  markDeployed: () => void
}

const AppStateContext = createContext<AppStateValue | null>(null)

const RANKED_ACTIONS = rankActions(HARDENING_ACTIONS)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<PageId>('overview')
  const [entryPointIds, setEntryPointIds] = useState<string[]>(DEFAULT_ENTRY_POINT_IDS)
  const [budget, setBudget] = useState<number>(MODEL.defaultBudget)
  const [focusedActionId, setFocusedActionId] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [deployed, setDeployed] = useState(false)
  const toastId = useRef(0)

  const toggleEntryPoint = useCallback((id: string) => {
    setEntryPointIds((current) =>
      current.includes(id) ? current.filter((e) => e !== id) : [...current, id],
    )
  }, [])

  const navigate = useCallback((next: PageId, options?: { focusAction?: string }) => {
    setPage(next)
    if (options?.focusAction) setFocusedActionId(options.focusAction)
    if (typeof window !== 'undefined') {
      document.getElementById('page-scroll')?.scrollTo({ top: 0, behavior: 'auto' })
    }
  }, [])

  const pushToast = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = ++toastId.current
    setToasts((current) => [...current, { ...toast, id }])
    window.setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id))
    }, 5200)
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id))
  }, [])

  const markDeployed = useCallback(() => setDeployed(true), [])

  const surface = useMemo(() => computeSurface(entryPointIds), [entryPointIds])
  const selectedActions = useMemo(
    () => selectWithinBudget(RANKED_ACTIONS, budget),
    [budget],
  )
  const combined = useMemo(
    () => combineEffects(selectedActions, surface),
    [selectedActions, surface],
  )

  const value = useMemo<AppStateValue>(
    () => ({
      page,
      navigate,
      entryPointIds,
      toggleEntryPoint,
      setEntryPoints: setEntryPointIds,
      budget,
      setBudget,
      surface,
      ranked: RANKED_ACTIONS,
      selectedActions,
      combined,
      focusedActionId,
      setFocusedActionId,
      toasts,
      pushToast,
      dismissToast,
      deployed,
      markDeployed,
    }),
    [
      page,
      navigate,
      entryPointIds,
      toggleEntryPoint,
      budget,
      surface,
      selectedActions,
      combined,
      focusedActionId,
      toasts,
      pushToast,
      dismissToast,
      deployed,
      markDeployed,
    ],
  )

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState(): AppStateValue {
  const context = useContext(AppStateContext)
  if (!context) throw new Error('useAppState must be used inside <AppStateProvider>')
  return context
}
