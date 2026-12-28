import { supabase } from './supabase'
import type { ContextOptionKind, UserContextOption } from '../types'

function getContextOptionError(error: unknown): Error {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    if (error.code === 'PGRST205' || error.code === 'PGRST204' || error.code === '42P01') {
      return new Error(
        'The Supabase context-options table is missing or not in the API schema cache. Run supabase/migrations/202612280002_user_context_options.sql in the Supabase SQL Editor, then refresh this page.',
      )
    }
    if (error.code === '42501') {
      return new Error(
        'Supabase denied access to context options. Verify the migration grants and Row-Level Security policies.',
      )
    }
    if (error.code === 'PGRST116') {
      return new Error(
        'Supabase did not return the updated option. Run migration 202612280003_manage_user_context_options.sql in the same project used by this app, then refresh.',
      )
    }
    if (error.code === '23505') {
      return new Error('An option with this name already exists in your personal list.')
    }
    if ('message' in error && typeof error.message === 'string') {
      return new Error(error.message)
    }
  }
  return error instanceof Error ? error : new Error('Unable to access Supabase context options.')
}

function getClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add the required VITE_SUPABASE_* values.')
  }
  return supabase
}

export async function fetchUserContextOptions(): Promise<UserContextOption[]> {
  const { data, error } = await getClient()
    .from('user_context_options')
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw getContextOptionError(error)
  return data
}

export async function createUserContextOption(input: {
  optionType: ContextOptionKind
  name: string
  description?: string
}): Promise<UserContextOption> {
  const { data, error } = await getClient()
    .from('user_context_options')
    .insert({
      option_type: input.optionType,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
    })
    .select('*')
    .single()
  if (error) throw getContextOptionError(error)
  return data
}

export async function updateUserContextOption(
  id: string,
  input: { name: string; description?: string },
): Promise<UserContextOption> {
  const client = getClient()
  const name = input.name.trim()
  const description = input.description?.trim() ?? ''
  const { error } = await client
    .from('user_context_options')
    .update({ name, description })
    .eq('id', id)
  if (error) throw getContextOptionError(error)

  const { data, error: verificationError } = await client
    .from('user_context_options')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (verificationError) throw getContextOptionError(verificationError)
  if (!data || data.name !== name || data.description !== description) {
    throw new Error(
      'Supabase did not save this edit. Verify migration 202612280003_manage_user_context_options.sql was run in the same project and that the signed-in user owns this option.',
    )
  }
  return data
}

export async function deleteUserContextOption(id: string): Promise<void> {
  const client = getClient()
  const { error } = await client
    .from('user_context_options')
    .delete()
    .eq('id', id)
  if (error) throw getContextOptionError(error)

  const { data, error: verificationError } = await client
    .from('user_context_options')
    .select('id')
    .eq('id', id)
    .maybeSingle()
  if (verificationError) throw getContextOptionError(verificationError)
  if (data) {
    throw new Error(
      'Supabase still returns this option after deletion. Verify migration 202612280003_manage_user_context_options.sql was run in the same project and that the signed-in user owns this option.',
    )
  }
}
