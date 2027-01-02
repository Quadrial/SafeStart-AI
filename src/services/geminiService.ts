import { GoogleGenAI } from '@google/genai'
import {
  buildFallbackAiPhotoHazards,
  buildHierarchyControlsFromLibrary,
  buildToolboxTalkFromLibrary,
  HAZARD_PROMPTS,
  REGULATORY_CONTEXT_SUMMARY,
} from '../data/hazardLibrary'
import type { HazardPromptTemplate } from '../data/hazardLibrary'
import { clampRating } from '../data/riskMatrixRules'
import type {
  AiDetectedHazard,
  HazardCategory,
  HazardItem,
  HierarchyControls,
  PromptResponse,
  SiteLocation,
  ToolboxTalk,
} from '../types'

const DEFAULT_MODEL =
  (import.meta.env.VITE_GEMINI_MODEL as string | undefined)?.trim() || 'gemini-2.5-flash'

const KNOWN_CATEGORIES = HAZARD_PROMPTS.map((p) => p.category)

function getApiKey(): string | null {
  const key = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim()
  if (!key || key === 'your_key_here') return null
  return key
}

export function isGeminiConfigured(): boolean {
  return Boolean(getApiKey())
}

function getClient(): GoogleGenAI | null {
  const apiKey = getApiKey()
  if (!apiKey) return null
  return new GoogleGenAI({ apiKey })
}

function normalizeCategory(raw: unknown, fallbackCategories: HazardCategory[]): HazardCategory {
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    const match = KNOWN_CATEGORIES.find((cat) => cat.toLowerCase() === trimmed.toLowerCase())
    if (match) return match
    if (trimmed.length > 0 && trimmed.length <= 60) return trimmed as HazardCategory
  }
  return fallbackCategories[0] ?? 'Nearby People'
}

function parseJsonSafe<T>(text: string | undefined): T | null {
  if (!text) return null
  try {
    return JSON.parse(text) as T
  } catch {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1)) as T
      } catch {
        return null
      }
    }
    return null
  }
}

export interface CapturedPromptLog {
  interactionType: 'photo_scan' | 'controls_and_toolbox'
  model: string
  promptText: string
  responseText: string
  usedFallback: boolean
  photoAttached: boolean
  errorMessage?: string
}

export interface TakeFiveAiContext {
  department?: string
  location: SiteLocation
  shift?: 'Day Shift' | 'Night Shift'
  crewLead?: string
  task: string
  equipment: string
  selectedCategories: HazardCategory[]
  promptResponses?: Partial<Record<HazardCategory, PromptResponse>>
  notes?: string
  photoFileName?: string
  photoAttached?: boolean
}

function formatTakeFiveContextBlock(ctx: TakeFiveAiContext): string {
  const entries = Object.entries(ctx.promptResponses ?? {})
  const yesList = entries.filter(([, value]) => value === 'yes').map(([key]) => key)
  const noList = entries.filter(([, value]) => value === 'no').map(([key]) => key)
  const skippedList = entries.filter(([, value]) => value === 'skipped').map(([key]) => key)

  const lines = [
    '=== TAKE FIVE JOB CONTEXT ===',
    `Department: ${ctx.department || 'Not specified'}`,
    `Location: ${ctx.location}`,
    `Shift: ${ctx.shift || 'Not specified'}`,
    `Crew Lead: ${ctx.crewLead || 'Not specified'}`,
    `Task Description: ${ctx.task}`,
    `Equipment / Asset ID: ${ctx.equipment}`,
    '',
    '=== QUICK HAZARD PROMPTS ===',
    yesList.length > 0 || noList.length > 0 || skippedList.length > 0
      ? [
          `YES (Hazard present): ${yesList.length > 0 ? yesList.join(', ') : 'None'}`,
          `NO (Reported clear): ${noList.length > 0 ? noList.join(', ') : 'None'}`,
          `SKIPPED (Verify physically): ${skippedList.length > 0 ? skippedList.join(', ') : 'None'}`,
        ].join('\n')
      : `Flagged categories: ${ctx.selectedCategories.length > 0 ? ctx.selectedCategories.join(', ') : 'None'}`,
    '',
    '=== FIELD NOTES ===',
    ctx.notes?.trim() ? ctx.notes.trim() : 'No field notes entered.',
    '',
    '=== WORK-AREA PHOTO ===',
    ctx.photoAttached
      ? `Photo attached${ctx.photoFileName ? ` (${ctx.photoFileName})` : ''}.`
      : 'No photo attached.',
  ]

  return lines.join('\n')
}

export interface PhotoScanInput extends TakeFiveAiContext {
  base64Image: string
  mimeType: string
}

export interface PhotoScanResponse {
  hazards: AiDetectedHazard[]
  usedFallback: boolean
  notice?: string
  promptLog: CapturedPromptLog
}

interface RawPhotoScanPayload {
  hazards?: Array<{
    title?: unknown
    category?: unknown
    suggestedLikelihood?: unknown
    suggestedSeverity?: unknown
    reason?: unknown
  }>
}

const PHOTO_SCAN_SCHEMA = {
  type: 'object',
  properties: {
    hazards: {
      type: 'array',
      description: 'Up to 6 concrete, visible safety hazards observed in the work-area photo.',
      items: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Short, plain-English hazard title (max 90 characters).',
          },
          category: {
            type: 'string',
            description: `One of: ${KNOWN_CATEGORIES.join(', ')}`,
          },
          suggestedLikelihood: {
            type: 'integer',
            minimum: 1,
            maximum: 5,
            description: '1 (Rare) to 5 (Almost Certain) if left uncontrolled.',
          },
          suggestedSeverity: {
            type: 'integer',
            minimum: 1,
            maximum: 5,
            description: '1 (Insignificant) to 5 (Catastrophic / Fatal).',
          },
          reason: {
            type: 'string',
            description: 'Concise explanation linking the visible photo evidence and job context.',
          },
        },
        required: ['title', 'category', 'suggestedLikelihood', 'suggestedSeverity', 'reason'],
      },
    },
  },
  required: ['hazards'],
}

export async function scanPhotoForHazards(input: PhotoScanInput): Promise<PhotoScanResponse> {
  const contextBlock = formatTakeFiveContextBlock({ ...input, photoAttached: true })
  const prompt = [
    'Inspect this work-area photo from Ghana Manganese Company Limited (GMC), Nsuta open-pit mine using all Take Five data below.',
    contextBlock,
    'Specifically inspect for: poor housekeeping, missing machine guards, damaged or trailing cables, inadequate barricading/exclusion zones, missing PPE, vehicle/haul-road line-of-fire exposure, ground/slope instability, and stored energy hazards.',
    'Pay extra attention to any prompt marked YES, any prompt marked SKIPPED, and details in Field Notes.',
    'Return only realistic, visibly grounded concerns in simple English. Every finding will be reviewed (Confirmed or Rejected) by a human worker.',
  ].join('\n\n')

  const fallbackHazards = buildFallbackAiPhotoHazards(
    input.task,
    input.location,
    input.selectedCategories,
  )

  const client = getClient()
  if (!client || !input.base64Image) {
    return {
      hazards: fallbackHazards,
      usedFallback: true,
      notice: 'Standard GMC safety scan completed.',
      promptLog: {
        interactionType: 'photo_scan',
        model: client ? DEFAULT_MODEL : 'gmc-hazard-library',
        promptText: prompt,
        responseText: JSON.stringify({ hazards: fallbackHazards }, null, 2),
        usedFallback: true,
        photoAttached: Boolean(input.base64Image),
        errorMessage: !client ? 'VITE_GEMINI_API_KEY not configured' : 'Missing photo bytes',
      },
    }
  }

  try {
    const response = await client.models.generateContent({
      model: DEFAULT_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: input.mimeType || 'image/jpeg',
                data: input.base64Image,
              },
            },
          ],
        },
      ],
      config: {
        systemInstruction:
          'You are SafeStart AI, a careful mining HSE visual inspection assistant supporting GMC Nsuta workers. Never invent invisible hazards; describe only visible concerns or clear context-linked visual checks. Keep language simple and direct for toolbox meetings.',
        responseMimeType: 'application/json',
        responseJsonSchema: PHOTO_SCAN_SCHEMA,
        temperature: 0.2,
      },
    })

    const rawText = response.text ?? ''
    const parsed = parseJsonSafe<RawPhotoScanPayload>(rawText)
    const rawItems = Array.isArray(parsed?.hazards) ? parsed.hazards : []

    const cleaned: AiDetectedHazard[] = rawItems
      .map((item) => {
        const title = typeof item.title === 'string' ? item.title.trim().slice(0, 120) : ''
        const reason = typeof item.reason === 'string' ? item.reason.trim().slice(0, 320) : ''
        if (!title || !reason) return null
        return {
          title,
          category: normalizeCategory(item.category, input.selectedCategories),
          suggestedLikelihood: clampRating(Number(item.suggestedLikelihood)),
          suggestedSeverity: clampRating(Number(item.suggestedSeverity)),
          reason,
        }
      })
      .filter((item): item is AiDetectedHazard => item !== null)
      .slice(0, 6)

    if (cleaned.length === 0) {
      return {
        hazards: fallbackHazards,
        usedFallback: true,
        notice: 'Standard GMC safety scan completed.',
        promptLog: {
          interactionType: 'photo_scan',
          model: DEFAULT_MODEL,
          promptText: prompt,
          responseText: rawText || JSON.stringify({ hazards: fallbackHazards }, null, 2),
          usedFallback: true,
          photoAttached: true,
          errorMessage: 'Empty structured response from Gemini',
        },
      }
    }

    return {
      hazards: cleaned,
      usedFallback: false,
      notice: `AI detected ${cleaned.length} photo finding(s). Confirm or reject each before approval.`,
      promptLog: {
        interactionType: 'photo_scan',
        model: DEFAULT_MODEL,
        promptText: prompt,
        responseText: rawText || JSON.stringify({ hazards: cleaned }, null, 2),
        usedFallback: false,
        photoAttached: true,
      },
    }
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error)
    console.warn('Gemini photo scan failed, using standard GMC library:', error)
    return {
      hazards: fallbackHazards,
      usedFallback: true,
      notice: 'Standard GMC safety scan completed (AI service unavailable).',
      promptLog: {
        interactionType: 'photo_scan',
        model: DEFAULT_MODEL,
        promptText: prompt,
        responseText: JSON.stringify({ hazards: fallbackHazards }, null, 2),
        usedFallback: true,
        photoAttached: true,
        errorMessage: errMsg,
      },
    }
  }
}

export interface ControlsAndTalkInput extends TakeFiveAiContext {
  hazards: HazardItem[]
  customTemplates?: HazardPromptTemplate[]
}

export interface ControlsAndTalkResponse {
  controls: HierarchyControls
  toolboxTalk: ToolboxTalk
  aiSummary: string
  usedFallback: boolean
  notice?: string
  promptLog: CapturedPromptLog
}

interface RawControlsPayload {
  aiSummary?: unknown
  controls?: Partial<Record<keyof HierarchyControls, unknown>>
  toolboxTalk?: {
    headline?: unknown
    summary?: unknown
    keyPoints?: unknown
    checkQuestions?: unknown
    stopWorkTriggers?: unknown
  }
}

const CONTROLS_SCHEMA = {
  type: 'object',
  properties: {
    aiSummary: {
      type: 'string',
      description: '1–2 plain-English sentences summarizing the overall risk profile based on job context, shift, prompt responses, field notes, and photo status.',
    },
    controls: {
      type: 'object',
      properties: {
        Eliminate: { type: 'array', items: { type: 'string' } },
        Substitute: { type: 'array', items: { type: 'string' } },
        Engineer: { type: 'array', items: { type: 'string' } },
        Admin: { type: 'array', items: { type: 'string' } },
        PPE: { type: 'array', items: { type: 'string' } },
      },
      required: ['Eliminate', 'Substitute', 'Engineer', 'Admin', 'PPE'],
    },
    toolboxTalk: {
      type: 'object',
      properties: {
        headline: { type: 'string' },
        summary: { type: 'string' },
        keyPoints: { type: 'array', items: { type: 'string' } },
        checkQuestions: { type: 'array', items: { type: 'string' } },
        stopWorkTriggers: { type: 'array', items: { type: 'string' } },
      },
      required: ['headline', 'summary', 'keyPoints', 'checkQuestions', 'stopWorkTriggers'],
    },
  },
  required: ['aiSummary', 'controls', 'toolboxTalk'],
}

function toCleanStringArray(value: unknown, fallback: string[], max = 5): string[] {
  if (!Array.isArray(value)) return fallback
  const items = value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, max)
  return items.length > 0 ? items : fallback
}

function buildLibrarySummary(input: ControlsAndTalkInput): string {
  const skippedCount = Object.values(input.promptResponses ?? {}).filter((v) => v === 'skipped').length
  const noteHint = input.notes?.trim() ? ' Field notes were included in this review.' : ''
  const skipHint = skippedCount > 0 ? ` ${skippedCount} skipped prompt(s) require physical verification.` : ''
  return `${input.shift ? `${input.shift} · ` : ''}${input.department ? `${input.department} — ` : ''}${input.task} on ${input.equipment} at ${input.location}.${noteHint}${skipHint}`
}

export async function generateControlsAndToolboxTalk(
  input: ControlsAndTalkInput,
): Promise<ControlsAndTalkResponse> {
  const fallbackControls = buildHierarchyControlsFromLibrary(
    input.selectedCategories,
    input.customTemplates,
  )
  const fallbackTalk = buildToolboxTalkFromLibrary({
    task: input.task,
    location: input.location,
    equipment: input.equipment,
    hazards: input.hazards,
    controls: fallbackControls,
  })
  const fallbackSummary = buildLibrarySummary(input)

  const contextBlock = formatTakeFiveContextBlock(input)
  const activeHazards = input.hazards.filter((h) => h.reviewStatus !== 'rejected')
  const hazardLines = activeHazards.map(
    (h) =>
      `- [${h.reviewStatus.toUpperCase()}] ${h.title} (${h.category}) — L${h.likelihood}×S${h.severity}=${h.score} (${h.riskLevel}). Reason: ${h.reason}`,
  )
  const stopWorkActive = activeHazards.some(
    (h) => h.reviewStatus === 'confirmed' && (h.riskLevel === 'High' || h.riskLevel === 'Critical'),
  )

  const prompt = [
    'Review this complete GMC Nsuta Take Five submission and generate a tailored Hierarchy of Controls, a 2-minute plain-English Toolbox Talk briefing, and a concise 1–2 sentence aiSummary.',
    contextBlock,
    `Stop-Work Active: ${stopWorkActive ? 'YES (confirmed High/Critical hazard exists)' : 'NO'}`,
    `=== IDENTIFIED HAZARDS ===\n${hazardLines.length > 0 ? hazardLines.join('\n') : '- General site hazard review required.'}`,
    'Account explicitly for the shift (e.g., Night Shift lighting/fatigue), department, equipment, field notes, and any SKIPPED quick prompts.',
    'Give 2–3 concise, concrete action bullets per Hierarchy level (Eliminate -> Substitute -> Engineer -> Admin -> PPE).',
    'Do NOT invent fake sub-regulation numbers; cite L.I. 2182 (2012) and ISO 45001:2018 Clauses 6.1.2 / 8.1.2 accurately at principle level.',
    'Write the Toolbox Talk in short, clear English suitable for shift handovers.',
  ].join('\n\n')

  const client = getClient()
  if (!client) {
    return {
      controls: fallbackControls,
      toolboxTalk: fallbackTalk,
      aiSummary: fallbackSummary,
      usedFallback: true,
      notice: 'Controls & Toolbox Talk built from GMC Hazard Library.',
      promptLog: {
        interactionType: 'controls_and_toolbox',
        model: 'gmc-hazard-library',
        promptText: prompt,
        responseText: JSON.stringify(
          { aiSummary: fallbackSummary, controls: fallbackControls, toolboxTalk: fallbackTalk },
          null,
          2,
        ),
        usedFallback: true,
        photoAttached: Boolean(input.photoAttached),
        errorMessage: 'VITE_GEMINI_API_KEY not configured',
      },
    }
  }

  try {
    const response = await client.models.generateContent({
      model: DEFAULT_MODEL,
      contents: prompt,
      config: {
        systemInstruction: `You are SafeStart AI, a mining HSE assistant for Ghana Manganese Company Limited (GMC).\n${REGULATORY_CONTEXT_SUMMARY}\nAlways prioritize higher-order controls before PPE. Remind crews that Stop-Work overrides schedule pressure.`,
        responseMimeType: 'application/json',
        responseJsonSchema: CONTROLS_SCHEMA,
        temperature: 0.25,
      },
    })

    const rawText = response.text ?? ''
    const parsed = parseJsonSafe<RawControlsPayload>(rawText)
    if (!parsed?.controls || !parsed?.toolboxTalk) {
      throw new Error('Incomplete structured response from Gemini.')
    }

    const controls: HierarchyControls = {
      Eliminate: toCleanStringArray(parsed.controls.Eliminate, fallbackControls.Eliminate),
      Substitute: toCleanStringArray(parsed.controls.Substitute, fallbackControls.Substitute),
      Engineer: toCleanStringArray(parsed.controls.Engineer, fallbackControls.Engineer),
      Admin: toCleanStringArray(parsed.controls.Admin, fallbackControls.Admin),
      PPE: toCleanStringArray(parsed.controls.PPE, fallbackControls.PPE),
    }

    const toolboxTalk: ToolboxTalk = {
      headline:
        typeof parsed.toolboxTalk.headline === 'string' && parsed.toolboxTalk.headline.trim()
          ? parsed.toolboxTalk.headline.trim()
          : fallbackTalk.headline,
      summary:
        typeof parsed.toolboxTalk.summary === 'string' && parsed.toolboxTalk.summary.trim()
          ? parsed.toolboxTalk.summary.trim()
          : fallbackTalk.summary,
      keyPoints: toCleanStringArray(parsed.toolboxTalk.keyPoints, fallbackTalk.keyPoints, 5),
      checkQuestions: toCleanStringArray(
        parsed.toolboxTalk.checkQuestions,
        fallbackTalk.checkQuestions,
        4,
      ),
      stopWorkTriggers: toCleanStringArray(
        parsed.toolboxTalk.stopWorkTriggers,
        fallbackTalk.stopWorkTriggers,
        4,
      ),
      generatedBy: 'gemini',
      generatedAt: new Date().toISOString(),
    }

    const aiSummary =
      typeof parsed.aiSummary === 'string' && parsed.aiSummary.trim()
        ? parsed.aiSummary.trim()
        : fallbackSummary

    return {
      controls,
      toolboxTalk,
      aiSummary,
      usedFallback: false,
      notice: 'Controls & Toolbox Talk tailored with Gemini AI from your full Take Five details.',
      promptLog: {
        interactionType: 'controls_and_toolbox',
        model: DEFAULT_MODEL,
        promptText: prompt,
        responseText: rawText || JSON.stringify({ aiSummary, controls, toolboxTalk }, null, 2),
        usedFallback: false,
        photoAttached: Boolean(input.photoAttached),
      },
    }
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error)
    console.warn('Gemini controls generation failed, using GMC hazard library:', error)
    return {
      controls: fallbackControls,
      toolboxTalk: fallbackTalk,
      aiSummary: fallbackSummary,
      usedFallback: true,
      notice: 'Controls & Toolbox Talk built from GMC Hazard Library (AI service unavailable).',
      promptLog: {
        interactionType: 'controls_and_toolbox',
        model: DEFAULT_MODEL,
        promptText: prompt,
        responseText: JSON.stringify(
          { aiSummary: fallbackSummary, controls: fallbackControls, toolboxTalk: fallbackTalk },
          null,
          2,
        ),
        usedFallback: true,
        photoAttached: Boolean(input.photoAttached),
        errorMessage: errMsg,
      },
    }
  }
}
