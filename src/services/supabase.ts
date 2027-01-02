import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  AssessmentStatus,
  HazardCategory,
  HazardItem,
  HierarchyControls,
  PromptResponse,
  RiskLevel,
  ToolboxTalk,
} from '../types'

export type TakeFiveAssessmentRow = {
  id: string
  owner_id: string
  reference_code: string
  department: string
  location: string
  task: string
  equipment: string
  shift: 'Day Shift' | 'Night Shift'
  crew_lead: string
  notes: string
  selected_categories: HazardCategory[]
  prompt_responses: Partial<Record<HazardCategory, PromptResponse>>
  photo_data_url: string | null
  photo_file_name: string | null
  hazards: HazardItem[]
  controls: HierarchyControls
  controls_source: 'gemini' | 'library'
  toolbox_talk: ToolboxTalk
  ai_summary: string | null
  status: AssessmentStatus
  highest_confirmed_level: RiskLevel | null
  highest_confirmed_score: number
  stop_work_triggered: boolean
  stop_work_acknowledged: boolean
  supervisor_name: string | null
  approved_at: string | null
  started_at: string
  completed_at: string
  completion_duration_seconds: number
  ai_scan_used: boolean
  ai_scan_fallback: boolean
  imported_from_csv: boolean
  created_at: string
  updated_at: string
}

export type AiPromptLogRow = {
  id: string
  owner_id: string
  assessment_id: string
  interaction_type: 'photo_scan' | 'controls_and_toolbox'
  model: string
  prompt_text: string
  response_text: string
  used_fallback: boolean
  photo_attached: boolean
  error_message: string | null
  created_at: string
}

export interface Database {
  public: {
    Tables: {
      task_lists: {
        Row: {
          id: string
          owner_id: string
          name: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id?: string
          name: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          name?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      task_items: {
        Row: {
          id: string
          list_id: string
          owner_id: string
          title: string
          is_completed: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          list_id: string
          owner_id?: string
          title: string
          is_completed?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          list_id?: string
          owner_id?: string
          title?: string
          is_completed?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'task_items_list_id_fkey'
            columns: ['list_id']
            isOneToOne: false
            referencedRelation: 'task_lists'
            referencedColumns: ['id']
          },
        ]
      }
      user_context_options: {
        Row: {
          id: string
          user_id: string
          option_type: 'department' | 'location' | 'hazard_prompt'
          name: string
          description: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          option_type: 'department' | 'location' | 'hazard_prompt'
          name: string
          description?: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          option_type?: 'department' | 'location' | 'hazard_prompt'
          name?: string
          description?: string
          created_at?: string
        }
        Relationships: []
      }
      take_five_assessments: {
        Row: TakeFiveAssessmentRow
        Insert: Omit<TakeFiveAssessmentRow, 'owner_id' | 'created_at' | 'updated_at'> & {
          owner_id?: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Omit<TakeFiveAssessmentRow, 'id' | 'owner_id' | 'created_at'>>
        Relationships: []
      }
      ai_prompt_logs: {
        Row: AiPromptLogRow
        Insert: {
          id?: string
          owner_id?: string
          assessment_id: string
          interaction_type: 'photo_scan' | 'controls_and_toolbox'
          model: string
          prompt_text: string
          response_text: string
          used_fallback?: boolean
          photo_attached?: boolean
          error_message?: string | null
          created_at?: string
        }
        Update: Partial<Omit<AiPromptLogRow, 'id' | 'owner_id' | 'created_at'>>
        Relationships: [
          {
            foreignKeyName: 'ai_prompt_logs_assessment_id_fkey'
            columns: ['assessment_id']
            isOneToOne: false
            referencedRelation: 'take_five_assessments'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabasePublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey)
export const supabase: SupabaseClient<Database> | null =
  isSupabaseConfigured && supabaseUrl && supabasePublishableKey
    ? createClient<Database>(supabaseUrl, supabasePublishableKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null
