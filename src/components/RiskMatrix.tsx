import {
  calculateRiskScore,
  getRiskBand,
  getRiskLevel,
  LIKELIHOOD_LABELS,
  RATING_SCALES,
  SEVERITY_LABELS,
} from '../data/riskMatrixRules'
import type { RatingScale } from '../types'

interface RiskMatrixProps {
  selectedLikelihood?: RatingScale
  selectedSeverity?: RatingScale
  onSelect?: (likelihood: RatingScale, severity: RatingScale) => void
  compact?: boolean
}

export function RiskMatrix({
  selectedLikelihood,
  selectedSeverity,
  onSelect,
  compact = false,
}: RiskMatrixProps) {
  const interactive = Boolean(onSelect)
  const rows = [...RATING_SCALES].reverse() // 5 (Almost Certain) down to 1 (Rare)

  return (
    <div className="w-full space-y-3">
      <div className="w-full">
        <div
          className={`mb-1.5 grid gap-1 text-center text-[10px] font-semibold text-slate-600 sm:gap-1.5 sm:text-[11px] ${
            compact
              ? 'grid-cols-[2.25rem_repeat(5,minmax(0,1fr))] sm:grid-cols-[3rem_repeat(5,minmax(0,1fr))]'
              : 'grid-cols-[2.75rem_repeat(5,minmax(0,1fr))] sm:grid-cols-[5.5rem_repeat(5,minmax(0,1fr))]'
          }`}
        >
          <div className="flex items-end justify-end pr-0.5 text-[9px] uppercase tracking-wide text-slate-400 sm:pr-1 sm:text-[10px]">
            L\S
          </div>
          {RATING_SCALES.map((severity) => (
            <div
              key={severity}
              className="min-w-0 px-0.5"
              title={`Severity ${severity}: ${SEVERITY_LABELS[severity].short} — ${SEVERITY_LABELS[severity].description}`}
            >
              <span className="block text-xs text-slate-900">{severity}</span>
              {!compact ? (
                <span className="hidden truncate text-[10px] font-normal text-slate-500 sm:block">
                  {SEVERITY_LABELS[severity].short}
                </span>
              ) : null}
            </div>
          ))}
        </div>

        <div className="space-y-1 sm:space-y-1.5">
          {rows.map((likelihood) => (
            <div
              key={likelihood}
              className={`grid items-center gap-1 sm:gap-1.5 ${
                compact
                  ? 'grid-cols-[2.25rem_repeat(5,minmax(0,1fr))] sm:grid-cols-[3rem_repeat(5,minmax(0,1fr))]'
                  : 'grid-cols-[2.75rem_repeat(5,minmax(0,1fr))] sm:grid-cols-[5.5rem_repeat(5,minmax(0,1fr))]'
              }`}
            >
              <div
                className="min-w-0 pr-1 text-right text-[10px] leading-tight text-slate-600 sm:pr-1.5 sm:text-[11px]"
                title={`Likelihood ${likelihood}: ${LIKELIHOOD_LABELS[likelihood].short} — ${LIKELIHOOD_LABELS[likelihood].description}`}
              >
                <span className="font-bold text-slate-900">L{likelihood}</span>
                {!compact ? (
                  <span className="ml-1 hidden truncate sm:inline">
                    {LIKELIHOOD_LABELS[likelihood].short}
                  </span>
                ) : null}
              </div>

              {RATING_SCALES.map((severity) => {
                const score = calculateRiskScore(likelihood, severity)
                const level = getRiskLevel(score)
                const band = getRiskBand(level)
                const isSelected =
                  selectedLikelihood === likelihood && selectedSeverity === severity

                return (
                  <button
                    key={`${likelihood}-${severity}`}
                    type="button"
                    disabled={!interactive}
                    onClick={() => onSelect?.(likelihood, severity)}
                    title={`L${likelihood} (${LIKELIHOOD_LABELS[likelihood].short}) × S${severity} (${SEVERITY_LABELS[severity].short}) = ${score} (${level})`}
                    aria-label={`Likelihood ${likelihood}, Severity ${severity}, score ${score}, ${level} risk`}
                    className={`flex h-10 w-full items-center justify-center rounded-lg text-xs font-bold transition-all sm:h-11 ${band.cellClass} ${
                      interactive ? 'cursor-pointer active:scale-95' : 'cursor-default'
                    } ${
                      isSelected
                        ? 'z-10 ring-2 ring-gmc-navy ring-offset-1 sm:ring-offset-2'
                        : 'ring-1 ring-inset ring-black/5'
                    }`}
                  >
                    {score}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-emerald-400" /> Low (1–4)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-amber-400" /> Medium (5–9)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-orange-400" /> High (10–16)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm bg-red-500" /> Critical (17–25)
        </span>
      </div>
    </div>
  )
}
