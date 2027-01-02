export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical'

export type RatingScale = 1 | 2 | 3 | 4 | 5

export type HazardCategory =
  | 'Energy Sources'
  | 'Moving Vehicles'
  | 'Ground Conditions'
  | 'Dust'
  | 'Noise'
  | 'Working at Height'
  | 'Electrical Work'
  | 'Nearby People'
  | (string & {})

export type SiteLocation =
  | 'Pit Bench'
  | 'Haul Road'
  | 'Workshop'
  | 'Crusher Area'
  | 'Maintenance Bay'
  | (string & {})

export type ContextOptionKind = 'department' | 'location' | 'hazard_prompt'

export interface UserContextOption {
  id: string
  user_id: string
  option_type: ContextOptionKind
  name: string
  description: string
  created_at: string
}

export type AssessmentStatus = 'Draft' | 'Pending Approval' | 'Stop-Work' | 'Approved'

export type HazardReviewStatus = 'pending' | 'confirmed' | 'rejected'

export type PromptResponse = 'yes' | 'no' | 'skipped'

export type HazardSource = 'prompt' | 'ai-photo' | 'library' | 'manual'

export type ControlLevel =
  | 'Eliminate'
  | 'Substitute'
  | 'Engineer'
  | 'Admin'
  | 'PPE'

export interface HierarchyControls {
  Eliminate: string[]
  Substitute: string[]
  Engineer: string[]
  Admin: string[]
  PPE: string[]
}

export interface HazardItem {
  id: string
  title: string
  category: HazardCategory
  likelihood: RatingScale
  severity: RatingScale
  score: number
  riskLevel: RiskLevel
  reason: string
  source: HazardSource
  reviewStatus: HazardReviewStatus
  regulatoryRef?: string
}

export interface ToolboxTalk {
  headline: string
  summary: string
  keyPoints: string[]
  checkQuestions: string[]
  stopWorkTriggers: string[]
  generatedBy: 'gemini' | 'library'
  generatedAt: string
}

export interface TakeFiveAssessment {
  id: string
  referenceCode: string
  department: string
  location: SiteLocation
  task: string
  equipment: string
  shift: 'Day Shift' | 'Night Shift'
  crewLead: string
  notes: string
  selectedCategories: HazardCategory[]
  promptResponses?: Partial<Record<HazardCategory, PromptResponse>>
  photoDataUrl?: string
  photoFileName?: string
  hazards: HazardItem[]
  controls: HierarchyControls
  controlsSource: 'gemini' | 'library'
  toolboxTalk: ToolboxTalk
  aiSummary?: string
  status: AssessmentStatus
  highestConfirmedLevel: RiskLevel | null
  highestConfirmedScore: number
  stopWorkTriggered: boolean
  stopWorkAcknowledged?: boolean
  supervisorName?: string
  approvedAt?: string
  startedAt: string
  completedAt: string
  completionDurationSeconds: number
  aiScanUsed: boolean
  aiScanFallback?: boolean
  importedFromCsv?: boolean
}

export interface AiDetectedHazard {
  title: string
  category: HazardCategory
  suggestedLikelihood: RatingScale
  suggestedSeverity: RatingScale
  reason: string
}

export interface AssessmentDraft {
  department: string
  location: SiteLocation
  task: string
  equipment: string
  shift: 'Day Shift' | 'Night Shift'
  crewLead: string
  selectedCategories: HazardCategory[]
  promptResponses?: Partial<Record<HazardCategory, PromptResponse>>
  notes: string
  photoDataUrl?: string
  photoFileName?: string
  startedAt: string
}
