import { Check, Sparkles, X } from 'lucide-react'
import type { HazardItem, HazardReviewStatus } from '../types'
import { RiskBadge } from './RiskBadge'

interface HazardCardProps {
  hazard: HazardItem
  selected?: boolean
  onSelect?: () => void
  onReviewChange: (hazardId: string, nextStatus: HazardReviewStatus) => void
}

const SOURCE_LABELS: Record<HazardItem['source'], string> = {
  'ai-photo': 'AI Photo Scan',
  prompt: 'Quick Prompt',
  library: 'GMC Library',
  manual: 'Manual Entry',
}

export function HazardCard({
  hazard,
  selected = false,
  onSelect,
  onReviewChange,
}: HazardCardProps) {
  const isConfirmed = hazard.reviewStatus === 'confirmed'
  const isRejected = hazard.reviewStatus === 'rejected'

  return (
    <article
      onClick={onSelect}
      className={`rounded-xl border bg-white p-4 transition-all ${
        selected
          ? 'border-gmc-navy ring-1 ring-gmc-navy'
          : isRejected
            ? 'border-slate-200 opacity-65'
            : isConfirmed && (hazard.riskLevel === 'High' || hazard.riskLevel === 'Critical')
              ? 'border-red-300 bg-red-50/30'
              : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
              {hazard.category}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-500 ring-1 ring-inset ring-slate-200">
              {hazard.source === 'ai-photo' ? (
                <Sparkles className="h-3 w-3 text-gmc-navy" aria-hidden="true" />
              ) : null}
              {SOURCE_LABELS[hazard.source]}
            </span>
          </div>

          <h3 className={`mt-2 text-sm font-semibold text-slate-900 ${isRejected ? 'line-through' : ''}`}>
            {hazard.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">{hazard.reason}</p>
          <p className="mt-1.5 text-[11px] font-medium text-slate-500">
            Likelihood {hazard.likelihood} × Severity {hazard.severity}
            {hazard.regulatoryRef ? ` · ${hazard.regulatoryRef}` : ''}
          </p>
        </div>

        <RiskBadge level={hazard.riskLevel} score={hazard.score} size="md" />
      </div>

      <div
        className="mt-3 grid grid-cols-2 gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onReviewChange(hazard.id, 'confirmed')}
          className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold transition-colors ${
            isConfirmed
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700'
          }`}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Confirm
        </button>

        <button
          type="button"
          onClick={() => onReviewChange(hazard.id, 'rejected')}
          className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold transition-colors ${
            isRejected
              ? 'border-slate-700 bg-slate-700 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500 hover:bg-slate-100'
          }`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
          Reject
        </button>
      </div>
    </article>
  )
}
