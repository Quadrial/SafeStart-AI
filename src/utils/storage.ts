import { summarizeAssessmentHazards } from '../data/riskMatrixRules'
import { SAMPLE_ASSESSMENTS } from '../data/sampleAssessments'
import type { AssessmentDraft, TakeFiveAssessment } from '../types'

const ASSESSMENTS_KEY = 'safestart_ai_assessments_v1'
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

export function loadAssessments(): TakeFiveAssessment[] {
  try {
    const key = getUserStorageKey(ASSESSMENTS_KEY)
    const raw = window.localStorage.getItem(key)
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(SAMPLE_ASSESSMENTS))
      return SAMPLE_ASSESSMENTS.map(recalculateAssessment)
    }

    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      window.localStorage.setItem(key, JSON.stringify(SAMPLE_ASSESSMENTS))
      return SAMPLE_ASSESSMENTS.map(recalculateAssessment)
    }

    return (parsed as TakeFiveAssessment[]).map(recalculateAssessment)
  } catch {
    return SAMPLE_ASSESSMENTS.map(recalculateAssessment)
  }
}

export function saveAssessments(items: TakeFiveAssessment[]): boolean {
  try {
    window.localStorage.setItem(getUserStorageKey(ASSESSMENTS_KEY), JSON.stringify(items))
    return true
  } catch {
    // Fallback if quota is exceeded by large base64 photos: strip older photos and retry
    try {
      const trimmed = items.map((item, idx) =>
        idx >= 3 && item.photoDataUrl ? { ...item, photoDataUrl: undefined } : item,
      )
      window.localStorage.setItem(getUserStorageKey(ASSESSMENTS_KEY), JSON.stringify(trimmed))
      return true
    } catch {
      return false
    }
  }
}

export function getAssessmentById(id: string): TakeFiveAssessment | undefined {
  return loadAssessments().find((item) => item.id === id)
}

export function upsertAssessment(item: TakeFiveAssessment): TakeFiveAssessment[] {
  const normalized = recalculateAssessment(item)
  const existing = loadAssessments()
  const idx = existing.findIndex((entry) => entry.id === normalized.id)
  const next =
    idx >= 0
      ? existing.map((entry, i) => (i === idx ? normalized : entry))
      : [normalized, ...existing]
  saveAssessments(next)
  return next
}

export function mergeAssessments(incoming: TakeFiveAssessment[]): TakeFiveAssessment[] {
  const existing = loadAssessments()
  const byId = new Map<string, TakeFiveAssessment>()
  for (const item of existing) {
    byId.set(item.id, item)
  }
  for (const item of incoming) {
    byId.set(item.id, recalculateAssessment(item))
  }
  const merged = Array.from(byId.values()).sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  )
  saveAssessments(merged)
  return merged
}

export function resetToSampleAssessments(): TakeFiveAssessment[] {
  const seeded = SAMPLE_ASSESSMENTS.map(recalculateAssessment)
  saveAssessments(seeded)
  return seeded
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

export function generateReferenceCode(existingCount: number): string {
  const num = 1001 + existingCount
  return `GMC-TF-${num}`
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (mins === 0) return `${secs}s`
  return `${mins}m ${secs.toString().padStart(2, '0')}s`
}
