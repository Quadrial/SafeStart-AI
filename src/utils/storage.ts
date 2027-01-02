import { summarizeAssessmentHazards } from '../data/riskMatrixRules'
import type { AssessmentDraft, TakeFiveAssessment } from '../types'

const DRAFT_KEY = 'safestart_ai_draft_v1'
let storageUserId: string | null = null

export function setStorageUserId(userId: string | null): void {
  storageUserId = userId
}

function getUserStorageKey(key: string): string {
  return `${key}_${storageUserId ?? 'unassigned'}`
}

export function recalculateAssessment(assessment: TakeFiveAssessment): TakeFiveAssessment {
  const summary = summarizeAssessmentHazards(
    assessment.hazards,
    Boolean(assessment.approvedAt && assessment.supervisorName),
  )
  return {
    ...assessment,
    status: summary.status,
    highestConfirmedLevel: summary.highestConfirmedLevel,
    highestConfirmedScore: summary.highestConfirmedScore,
    stopWorkTriggered: summary.stopWorkTriggered,
  }
}

export function saveDraft(draft: AssessmentDraft): void {
  try {
    window.localStorage.setItem(getUserStorageKey(DRAFT_KEY), JSON.stringify(draft))
  } catch {
    try {
      window.localStorage.setItem(
        getUserStorageKey(DRAFT_KEY),
        JSON.stringify({ ...draft, photoDataUrl: undefined }),
      )
    } catch {
      // Ignore draft persistence failures
    }
  }
}

export function loadDraft(): AssessmentDraft | null {
  try {
    const raw = window.localStorage.getItem(getUserStorageKey(DRAFT_KEY))
    return raw ? (JSON.parse(raw) as AssessmentDraft) : null
  } catch {
    return null
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(getUserStorageKey(DRAFT_KEY))
  } catch {
    // Ignore storage errors
  }
}

export function generateReferenceCode(existingItems: TakeFiveAssessment[] = []): string {
  let maxNumber = 1000
  for (const item of existingItems) {
    const match = /(\d+)$/.exec(item.referenceCode)
    if (match) {
      const parsed = Number.parseInt(match[1], 10)
      if (Number.isFinite(parsed) && parsed > maxNumber) {
        maxNumber = parsed
      }
    }
  }
  return `GMC-TF-${maxNumber + 1}`
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—'
  const rounded = Math.round(seconds)
  const hours = Math.floor(rounded / 3600)
  const mins = Math.floor((rounded % 3600) / 60)
  const secs = rounded % 60
  if (hours > 0) return `${hours}h ${mins}m`
  if (mins === 0) return `${secs}s`
  return `${mins}m ${secs.toString().padStart(2, '0')}s`
}
