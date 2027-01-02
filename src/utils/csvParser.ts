import Papa from 'papaparse'
import {
  buildHierarchyControlsFromLibrary,
  buildToolboxTalkFromLibrary,
  getHazardPromptTemplate,
  HAZARD_PROMPTS,
  SITE_LOCATIONS,
} from '../data/hazardLibrary'
import { clampRating, evaluateHazardRating, summarizeAssessmentHazards } from '../data/riskMatrixRules'
import type {
  HazardCategory,
  HazardItem,
  HazardReviewStatus,
  SiteLocation,
  TakeFiveAssessment,
} from '../types'
import { generateReferenceCode } from './storage'

export interface CsvImportResult {
  assessments: TakeFiveAssessment[]
  errors: string[]
}

const KNOWN_CATEGORIES = HAZARD_PROMPTS.map((p) => p.category)
const KNOWN_LOCATIONS = SITE_LOCATIONS.map((s) => s.id)

function normalizeRow(raw: Record<string, unknown>): Record<string, string> {
  const normalized: Record<string, string> = {}
  for (const [key, value] of Object.entries(raw)) {
    const cleanKey = key.trim().toLowerCase().replace(/[\s-]+/g, '_')
    normalized[cleanKey] =
      typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim()
  }
  return normalized
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const key of keys) {
    if (row[key]) return row[key]
  }
  return ''
}

function matchCategory(raw: string): HazardCategory {
  if (!raw) return 'Moving Vehicles'
  const match = KNOWN_CATEGORIES.find((cat) => cat.toLowerCase() === raw.toLowerCase())
  return match ?? (raw as HazardCategory)
}

function matchLocation(raw: string): SiteLocation {
  if (!raw) return 'Haul Road'
  const match = KNOWN_LOCATIONS.find((loc) => loc.toLowerCase() === raw.toLowerCase())
  return match ?? (raw as SiteLocation)
}

function parseReviewStatus(raw: string): HazardReviewStatus {
  const lower = raw.toLowerCase()
  if (lower === 'confirmed' || lower === 'yes') return 'confirmed'
  if (lower === 'rejected' || lower === 'no') return 'rejected'
  return 'confirmed'
}

export async function parseInspectionsCsv(
  file: File,
  existingItems: TakeFiveAssessment[] = [],
): Promise<CsvImportResult> {
  return new Promise((resolve) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      complete: (results) => {
        const errors: string[] = []
        for (const err of results.errors) {
          errors.push(`Row ${(err.row ?? 0) + 2}: ${err.message}`)
        }

        const grouped = new Map<
          string,
          {
            referenceCode: string
            department: string
            location: SiteLocation
            task: string
            equipment: string
            shift: 'Day Shift' | 'Night Shift'
            crewLead: string
            notes: string
            supervisorName?: string
            approvedAt?: string
            completedAt: string
            hazards: HazardItem[]
          }
        >()

        let nextSeq = (() => {
          let max = 1000
          for (const item of existingItems) {
            const match = /(\d+)$/.exec(item.referenceCode)
            if (match) max = Math.max(max, Number.parseInt(match[1], 10))
          }
          return max + 1
        })()

        results.data.forEach((rawRow, index) => {
          const rowNumber = index + 2
          const row = normalizeRow(rawRow)
          const task = pick(row, ['task', 'task_description', 'job', 'activity'])
          const hazardTitle = pick(row, ['hazard', 'hazard_title', 'risk', 'title'])

          if (!task && !hazardTitle) {
            errors.push(`Row ${rowNumber}: skipped (missing both task and hazard columns).`)
            return
          }

          const refRaw = pick(row, ['reference_code', 'reference', 'ref', 'id'])
          const groupKey = refRaw || `csv-row-${rowNumber}`
          const referenceCode = refRaw || `GMC-TF-${nextSeq++}`

          const location = matchLocation(pick(row, ['location', 'site', 'area']))
          const department = pick(row, ['department', 'dept']) || 'Mining Operations'
          const equipment = pick(row, ['equipment', 'asset', 'machine']) || 'Unspecified equipment'
          const shiftRaw = pick(row, ['shift']).toLowerCase()
          const shift: 'Day Shift' | 'Night Shift' = shiftRaw.includes('night')
            ? 'Night Shift'
            : 'Day Shift'
          const crewLead = pick(row, ['crew_lead', 'worker', 'inspector', 'name']) || 'Imported Crew'
          const notes = pick(row, ['notes', 'comments', 'reason'])
          const supervisorName = pick(row, ['supervisor', 'supervisor_name', 'approved_by']) || undefined
          const rawDate = pick(row, ['date', 'completed_at', 'timestamp'])
          const parsedDate =
            rawDate && !Number.isNaN(Date.parse(rawDate))
              ? new Date(rawDate).toISOString()
              : new Date().toISOString()
          const approvedAt = supervisorName ? parsedDate : undefined

          const category = matchCategory(pick(row, ['category', 'hazard_category']))
          const likelihood = clampRating(Number(pick(row, ['likelihood', 'l']) || 3))
          const severity = clampRating(Number(pick(row, ['severity', 's']) || 3))
          const evaluated = evaluateHazardRating(likelihood, severity)
          const reviewStatus = parseReviewStatus(pick(row, ['review_status', 'status']))

          const hazard: HazardItem = {
            id: `csv-${Date.now()}-${index + 1}`,
            title: hazardTitle || getHazardPromptTemplate(category).defaultTitle,
            category,
            likelihood: evaluated.likelihood,
            severity: evaluated.severity,
            score: evaluated.score,
            riskLevel: evaluated.riskLevel,
            reason: notes || `Imported from ${file.name} (row ${rowNumber}).`,
            source: 'library',
            reviewStatus,
            regulatoryRef: getHazardPromptTemplate(category).regulatoryRef,
          }

          const current = grouped.get(groupKey)
          if (current) {
            current.hazards.push(hazard)
          } else {
            grouped.set(groupKey, {
              referenceCode,
              department,
              location,
              task: task || hazardTitle,
              equipment,
              shift,
              crewLead,
              notes: notes || `Imported from ${file.name}.`,
              supervisorName,
              approvedAt,
              completedAt: parsedDate,
              hazards: [hazard],
            })
          }
        })

        const assessments: TakeFiveAssessment[] = []
        let createdIdx = 0
        for (const group of grouped.values()) {
          createdIdx += 1
          const categories = Array.from(new Set(group.hazards.map((h) => h.category)))
          const controls = buildHierarchyControlsFromLibrary(categories)
          const toolboxTalk = buildToolboxTalkFromLibrary({
            task: group.task,
            location: group.location,
            equipment: group.equipment,
            hazards: group.hazards,
            controls,
          })
          const summary = summarizeAssessmentHazards(
            group.hazards,
            Boolean(group.approvedAt && group.supervisorName),
          )
          const id = `csv-${group.referenceCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${createdIdx}`

          assessments.push({
            id,
            referenceCode: group.referenceCode || generateReferenceCode(existingItems),
            department: group.department,
            location: group.location,
            task: group.task,
            equipment: group.equipment,
            shift: group.shift,
            crewLead: group.crewLead,
            notes: group.notes,
            selectedCategories: categories,
            hazards: group.hazards,
            controls,
            controlsSource: 'library',
            toolboxTalk,
            status: summary.status,
            highestConfirmedLevel: summary.highestConfirmedLevel,
            highestConfirmedScore: summary.highestConfirmedScore,
            stopWorkTriggered: summary.stopWorkTriggered,
            supervisorName: group.supervisorName,
            approvedAt: group.approvedAt,
            startedAt: group.completedAt,
            completedAt: group.completedAt,
            completionDurationSeconds: 180,
            aiScanUsed: false,
            importedFromCsv: true,
          })
        }

        if (assessments.length === 0 && errors.length === 0) {
          errors.push(
            'No rows found in CSV file. Include columns such as task, location, hazard, category, likelihood, severity.',
          )
        }

        resolve({ assessments, errors })
      },
      error: (err) => {
        resolve({
          assessments: [],
          errors: [`CSV parse failed: ${err.message}`],
        })
      },
    })
  })
}

export function downloadCsvTemplate(): void {
  const header =
    'reference_code,date,department,location,shift,crew_lead,equipment,task,hazard,category,likelihood,severity,review_status,supervisor,notes'
  const blob = new Blob([`${header}\n`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'safestart-import-template.csv'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
