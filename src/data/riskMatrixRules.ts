import type {
  AssessmentStatus,
  HazardItem,
  RatingScale,
  RiskLevel,
} from '../types'

export interface RiskBand {
  level: RiskLevel
  min: number
  max: number
  action: string
  stopWorkRequired: boolean
  badgeClass: string
  cellClass: string
  dotClass: string
  chartColor: string
}

export const LIKELIHOOD_LABELS: Record<RatingScale, { short: string; description: string }> = {
  1: { short: 'Rare', description: 'Almost never happens in normal operations' },
  2: { short: 'Unlikely', description: 'Could happen occasionally during the year' },
  3: { short: 'Possible', description: 'Might happen at some point on this shift' },
  4: { short: 'Likely', description: 'Expected to happen often if uncontrolled' },
  5: { short: 'Almost Certain', description: 'Very likely to happen right now without controls' },
}

export const SEVERITY_LABELS: Record<RatingScale, { short: string; description: string }> = {
  1: { short: 'Insignificant', description: 'No injury or minor discomfort only' },
  2: { short: 'Minor', description: 'First aid injury, no lost work time' },
  3: { short: 'Moderate', description: 'Medical treatment or temporary restriction' },
  4: { short: 'Major', description: 'Serious injury, hospitalization, or lost time' },
  5: { short: 'Catastrophic', description: 'Potential fatality or permanent disability' },
}

export const RISK_BANDS: RiskBand[] = [
  {
    level: 'Low',
    min: 1,
    max: 4,
    action: 'Proceed with standard toolbox controls and routine monitoring.',
    stopWorkRequired: false,
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    cellClass: 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200',
    dotClass: 'bg-emerald-500',
    chartColor: '#059669',
  },
  {
    level: 'Medium',
    min: 5,
    max: 9,
    action: 'Apply specific controls and brief crew before starting work.',
    stopWorkRequired: false,
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/25',
    cellClass: 'bg-amber-100 text-amber-900 hover:bg-amber-200',
    dotClass: 'bg-amber-500',
    chartColor: '#d97706',
  },
  {
    level: 'High',
    min: 10,
    max: 16,
    action: 'Stop work until controls lower risk and supervisor approves.',
    stopWorkRequired: true,
    badgeClass: 'bg-orange-50 text-orange-800 ring-orange-600/25',
    cellClass: 'bg-orange-200 text-orange-950 hover:bg-orange-300',
    dotClass: 'bg-orange-500',
    chartColor: '#ea580c',
  },
  {
    level: 'Critical',
    min: 17,
    max: 25,
    action: 'IMMEDIATE STOP-WORK. Isolate hazard and escalate to mine supervision.',
    stopWorkRequired: true,
    badgeClass: 'bg-red-50 text-red-700 ring-red-600/25',
    cellClass: 'bg-red-200 text-red-950 hover:bg-red-300',
    dotClass: 'bg-red-600',
    chartColor: '#dc2626',
  },
]

export const RATING_SCALES: RatingScale[] = [1, 2, 3, 4, 5]

export function clampRating(value: number): RatingScale {
  const rounded = Math.round(Number.isFinite(value) ? value : 3)
  if (rounded <= 1) return 1
  if (rounded >= 5) return 5
  return rounded as RatingScale
}

export function calculateRiskScore(likelihood: RatingScale, severity: RatingScale): number {
  return clampRating(likelihood) * clampRating(severity)
}

export function getRiskLevel(score: number): RiskLevel {
  if (score <= 4) return 'Low'
  if (score <= 9) return 'Medium'
  if (score <= 16) return 'High'
  return 'Critical'
}

export function getRiskBand(level: RiskLevel): RiskBand {
  return RISK_BANDS.find((band) => band.level === level) ?? RISK_BANDS[0]
}

export function evaluateHazardRating(likelihood: RatingScale, severity: RatingScale): {
  likelihood: RatingScale
  severity: RatingScale
  score: number
  riskLevel: RiskLevel
  stopWorkRequired: boolean
} {
  const safeL = clampRating(likelihood)
  const safeS = clampRating(severity)
  const score = calculateRiskScore(safeL, safeS)
  const riskLevel = getRiskLevel(score)
  return {
    likelihood: safeL,
    severity: safeS,
    score,
    riskLevel,
    stopWorkRequired: riskLevel === 'High' || riskLevel === 'Critical',
  }
}

export function isStopWorkRisk(level: RiskLevel | null): boolean {
  return level === 'High' || level === 'Critical'
}

export function summarizeAssessmentHazards(
  hazards: HazardItem[],
  alreadyApproved = false,
): {
  confirmedHazards: HazardItem[]
  pendingCount: number
  highestConfirmedScore: number
  highestConfirmedLevel: RiskLevel | null
  stopWorkTriggered: boolean
  status: AssessmentStatus
} {
  const confirmedHazards = hazards.filter((h) => h.reviewStatus === 'confirmed')
  const pendingCount = hazards.filter((h) => h.reviewStatus === 'pending').length

  let highestConfirmedScore = 0
  let highestConfirmedLevel: RiskLevel | null = null

  for (const hazard of confirmedHazards) {
    if (hazard.score > highestConfirmedScore) {
      highestConfirmedScore = hazard.score
      highestConfirmedLevel = hazard.riskLevel
    }
  }

  const stopWorkTriggered = isStopWorkRisk(highestConfirmedLevel)

  let status: AssessmentStatus = 'Pending Approval'
  if (alreadyApproved) {
    status = 'Approved'
  } else if (stopWorkTriggered) {
    status = 'Stop-Work'
  }

  return {
    confirmedHazards,
    pendingCount,
    highestConfirmedScore,
    highestConfirmedLevel,
    stopWorkTriggered,
    status,
  }
}
