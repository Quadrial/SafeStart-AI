import {
  buildFallbackAiPhotoHazards,
  buildHierarchyControlsFromLibrary,
  buildToolboxTalkFromLibrary,
} from '../data/hazardLibrary'
import type { HazardPromptTemplate } from '../data/hazardLibrary'
import type {
  AiDetectedHazard,
  HazardCategory,
  HazardItem,
  HierarchyControls,
  SiteLocation,
  ToolboxTalk,
} from '../types'

export function isGeminiConfigured(): boolean {
  const key = import.meta.env.VITE_GEMINI_API_KEY
  return Boolean(key && key !== 'your_key_here')
}

export interface PhotoScanInput {
  base64Image: string
  mimeType: string
  task: string
  location: SiteLocation
  equipment: string
  selectedCategories: HazardCategory[]
  notes: string
}

export interface PhotoScanResponse {
  hazards: AiDetectedHazard[]
  usedFallback: boolean
  notice?: string
}

// Phase 3 will connect live @google/genai multimodal JSON scanning here.
export async function scanPhotoForHazards(input: PhotoScanInput): Promise<PhotoScanResponse> {
  return {
    hazards: buildFallbackAiPhotoHazards(
      input.task,
      input.location,
      input.selectedCategories,
    ),
    usedFallback: true,
    notice: 'Deterministic library scan active. Live Gemini photo analysis will be wired in Phase 3.',
  }
}

export interface ControlsAndTalkInput {
  task: string
  location: SiteLocation
  equipment: string
  selectedCategories: HazardCategory[]
  hazards: HazardItem[]
  customTemplates?: HazardPromptTemplate[]
}

export interface ControlsAndTalkResponse {
  controls: HierarchyControls
  toolboxTalk: ToolboxTalk
  usedFallback: boolean
}

// Phase 3 will ground live @google/genai generation in L.I. 2182, ISO 45001:2018 & Hierarchy of Controls.
export async function generateControlsAndToolboxTalk(
  input: ControlsAndTalkInput,
): Promise<ControlsAndTalkResponse> {
  const controls = buildHierarchyControlsFromLibrary(
    input.selectedCategories,
    input.customTemplates,
  )
  const toolboxTalk = buildToolboxTalkFromLibrary({
    task: input.task,
    location: input.location,
    equipment: input.equipment,
    hazards: input.hazards,
    controls,
  })
  return {
    controls,
    toolboxTalk,
    usedFallback: true,
  }
}
