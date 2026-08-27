import type { Criticality, EdgeKind, Effort, Severity } from '@/types'

export const CRITICALITY_LABEL: Record<Criticality, string> = {
  'safety-critical': 'Safety-critical',
  high: 'High',
  moderate: 'Moderate',
  low: 'Low',
}

export const CRITICALITY_CLASS: Record<Criticality, string> = {
  'safety-critical': 'text-crit border-crit/40 bg-crit/10',
  high: 'text-warn border-warn/40 bg-warn/10',
  moderate: 'text-info border-info/40 bg-info/10',
  low: 'text-ink-muted border-line-strong bg-surface-2',
}

export const SEVERITY_CLASS: Record<Severity, string> = {
  Critical: 'text-crit border-crit/40 bg-crit/10',
  High: 'text-warn border-warn/40 bg-warn/10',
  Medium: 'text-info border-info/40 bg-info/10',
  Low: 'text-ink-muted border-line-strong bg-surface-2',
}

export const EFFORT_CLASS: Record<Effort, string> = {
  LOW: 'text-safe border-safe/40 bg-safe/10',
  MEDIUM: 'text-warn border-warn/40 bg-warn/10',
  HIGH: 'text-crit border-crit/40 bg-crit/10',
}

export const EDGE_KIND_CLASS: Record<EdgeKind, string> = {
  'credential-reuse': 'text-violet',
  exploit: 'text-crit',
  'permitted-flow': 'text-accent',
  'physical-actuation': 'text-warn',
  inactive: 'text-ink-dim',
}

export function pct(value: number, digits = 1) {
  return `${value.toFixed(digits)}%`
}

export function plural(n: number, one: string, many = `${one}s`) {
  return n === 1 ? one : many
}
