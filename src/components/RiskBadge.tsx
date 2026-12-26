import { getRiskBand } from '../data/riskMatrixRules'
import type { AssessmentStatus, RiskLevel } from '../types'

interface RiskBadgeProps {
  level: RiskLevel
  score?: number
  size?: 'sm' | 'md'
}

export function RiskBadge({ level, score, size = 'sm' }: RiskBadgeProps) {
  const band = getRiskBand(level)
  const sizeClass = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-xs'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset ${sizeClass} ${band.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${band.dotClass}`} aria-hidden="true" />
      <span>{level}</span>
      {typeof score === 'number' ? <span className="opacity-80">({score})</span> : null}
    </span>
  )
}

interface StatusBadgeProps {
  status: AssessmentStatus
}

const STATUS_CLASSES: Record<AssessmentStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  'Pending Approval': 'bg-amber-50 text-amber-800 ring-amber-600/25',
  'Stop-Work': 'bg-red-600 text-white ring-red-700',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/25',
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STATUS_CLASSES[status]}`}
    >
      {status}
    </span>
  )
}
