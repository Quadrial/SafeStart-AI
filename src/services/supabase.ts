import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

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
