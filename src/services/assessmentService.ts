import type { TakeFiveAssessment } from '../types'
import { recalculateAssessment } from '../utils/storage'
import { supabase } from './supabase'
import type { AiPromptLogRow, TakeFiveAssessmentRow } from './supabase'

export type { AiPromptLogRow }

export interface AiPromptLogInput {
  assessmentId: string
  interactionType: 'photo_scan' | 'controls_and_toolbox'
  model: string
  promptText: string
  responseText: string
  usedFallback: boolean
  photoAttached: boolean
  errorMessage?: string
}

function getClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add the required VITE_SUPABASE_* values.')
  }
  return supabase
}

function getDbError(error: unknown): Error {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    if (error.code === 'PGRST205' || error.code === 'PGRST204' || error.code === '42P01') {
      return new Error(
        'Database tables for assessments/AI logs are missing. Run supabase/migrations/202701020002_assessments_and_ai_logs.sql in the Supabase SQL Editor, then refresh.',
      )
    }
    if (error.code === '42501') {
      return new Error('Permission denied by Supabase Row-Level Security policies.')
    }
    if (error.code === '23505') {
      return new Error('An assessment with this reference code already exists in your account.')
    }
    if ('message' in error && typeof error.message === 'string') {
      return new Error(error.message)
    }
  }
  return error instanceof Error ? error : new Error('Database request failed.')
}

function rowToAssessment(row: TakeFiveAssessmentRow): TakeFiveAssessment {
  return recalculateAssessment({
    id: row.id,
    referenceCode: row.reference_code,
    department: row.department,
    location: row.location,
    task: row.task,
    equipment: row.equipment,
    shift: row.shift,
    crewLead: row.crew_lead,
    notes: row.notes,
    selectedCategories: Array.isArray(row.selected_categories) ? row.selected_categories : [],
    promptResponses: row.prompt_responses ?? {},
    photoDataUrl: row.photo_data_url ?? undefined,
    photoFileName: row.photo_file_name ?? undefined,
    hazards: Array.isArray(row.hazards) ? row.hazards : [],
    controls: row.controls,
    controlsSource: row.controls_source,
    toolboxTalk: row.toolbox_talk,
    aiSummary: row.ai_summary ?? undefined,
    status: row.status,
    highestConfirmedLevel: row.highest_confirmed_level,
    highestConfirmedScore: row.highest_confirmed_score,
    stopWorkTriggered: row.stop_work_triggered,
    stopWorkAcknowledged: row.stop_work_acknowledged,
    supervisorName: row.supervisor_name ?? undefined,
    approvedAt: row.approved_at ?? undefined,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    completionDurationSeconds: row.completion_duration_seconds,
    aiScanUsed: row.ai_scan_used,
    aiScanFallback: row.ai_scan_fallback,
    importedFromCsv: row.imported_from_csv,
  })
}

function assessmentToInsert(assessment: TakeFiveAssessment) {
  const normalized = recalculateAssessment(assessment)
  return {
    id: normalized.id,
    reference_code: normalized.referenceCode,
    department: normalized.department,
    location: normalized.location,
    task: normalized.task,
    equipment: normalized.equipment,
    shift: normalized.shift,
    crew_lead: normalized.crewLead,
    notes: normalized.notes,
    selected_categories: normalized.selectedCategories,
    prompt_responses: normalized.promptResponses ?? {},
    photo_data_url: normalized.photoDataUrl ?? null,
    photo_file_name: normalized.photoFileName ?? null,
    hazards: normalized.hazards,
    controls: normalized.controls,
    controls_source: normalized.controlsSource,
    toolbox_talk: normalized.toolboxTalk,
    ai_summary: normalized.aiSummary ?? null,
    status: normalized.status,
    highest_confirmed_level: normalized.highestConfirmedLevel,
    highest_confirmed_score: normalized.highestConfirmedScore,
    stop_work_triggered: normalized.stopWorkTriggered,
    stop_work_acknowledged: Boolean(normalized.stopWorkAcknowledged),
    supervisor_name: normalized.supervisorName ?? null,
    approved_at: normalized.approvedAt ?? null,
    started_at: normalized.startedAt,
    completed_at: normalized.completedAt,
    completion_duration_seconds: normalized.completionDurationSeconds,
    ai_scan_used: normalized.aiScanUsed,
    ai_scan_fallback: Boolean(normalized.aiScanFallback),
    imported_from_csv: Boolean(normalized.importedFromCsv),
  }
}

export async function fetchAssessmentsFromDb(): Promise<TakeFiveAssessment[]> {
  const { data, error } = await getClient()
    .from('take_five_assessments')
    .select('*')
    .order('completed_at', { ascending: false })
  if (error) throw getDbError(error)
  return (data ?? []).map(rowToAssessment)
}

export async function fetchAssessmentByIdFromDb(id: string): Promise<TakeFiveAssessment | null> {
  const { data, error } = await getClient()
    .from('take_five_assessments')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw getDbError(error)
  return data ? rowToAssessment(data) : null
}

export async function saveAssessmentToDb(
  assessment: TakeFiveAssessment,
): Promise<TakeFiveAssessment> {
  const { data, error } = await getClient()
    .from('take_five_assessments')
    .upsert(assessmentToInsert(assessment), { onConflict: 'id' })
    .select('*')
    .single()
  if (error) throw getDbError(error)
  return rowToAssessment(data)
}

export async function saveAssessmentsBatchToDb(
  assessments: TakeFiveAssessment[],
): Promise<TakeFiveAssessment[]> {
  if (assessments.length === 0) return []
  const payload = assessments.map(assessmentToInsert)
  const { data, error } = await getClient()
    .from('take_five_assessments')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
  if (error) throw getDbError(error)
  return (data ?? []).map(rowToAssessment)
}

export async function deleteAssessmentFromDb(id: string): Promise<void> {
  const { data, error } = await getClient()
    .from('take_five_assessments')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) throw getDbError(error)
  if (!data) throw new Error('Assessment not found or you do not have permission to delete it.')
}

export async function logAiPromptToDb(entry: AiPromptLogInput): Promise<AiPromptLogRow> {
  const { data, error } = await getClient()
    .from('ai_prompt_logs')
    .insert({
      assessment_id: entry.assessmentId,
      interaction_type: entry.interactionType,
      model: entry.model,
      prompt_text: entry.promptText,
      response_text: entry.responseText,
      used_fallback: entry.usedFallback,
      photo_attached: entry.photoAttached,
      error_message: entry.errorMessage ?? null,
    })
    .select('*')
    .single()
  if (error) throw getDbError(error)
  return data
}

export async function fetchAiLogsForAssessment(assessmentId: string): Promise<AiPromptLogRow[]> {
  const { data, error } = await getClient()
    .from('ai_prompt_logs')
    .select('*')
    .eq('assessment_id', assessmentId)
    .order('created_at', { ascending: false })
  if (error) throw getDbError(error)
  return data ?? []
}
