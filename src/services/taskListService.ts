import { supabase } from './supabase'
import type { Database } from './supabase'

type TaskListRow = Database['public']['Tables']['task_lists']['Row']
export type TaskItem = Database['public']['Tables']['task_items']['Row']

export type TaskList = TaskListRow & {
  items: TaskItem[]
}

function getClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add the required VITE_SUPABASE_* values.')
  }
  return supabase
}

export async function fetchTaskLists(): Promise<TaskList[]> {
  const client = getClient()
  const { data: listRows, error: listError } = await client
    .from('task_lists')
    .select('*')
    .order('updated_at', { ascending: false })
  if (listError) throw listError
  if (listRows.length === 0) return []

  const { data: itemRows, error: itemError } = await client
    .from('task_items')
    .select('*')
    .in(
      'list_id',
      listRows.map((list) => list.id),
    )
    .order('created_at', { ascending: true })
  if (itemError) throw itemError

  const itemsByList = new Map<string, TaskItem[]>()
  for (const item of itemRows) {
    const listItems = itemsByList.get(item.list_id) ?? []
    listItems.push(item)
    itemsByList.set(item.list_id, listItems)
  }

  return listRows.map((list) => ({ ...list, items: itemsByList.get(list.id) ?? [] }))
}

export async function createTaskList(name: string): Promise<TaskList> {
  const client = getClient()
  const { data, error } = await client
    .from('task_lists')
    .insert({ name: name.trim() })
    .select('*')
    .single()
  if (error) throw error
  return { ...data, items: [] }
}

export async function renameTaskList(id: string, name: string): Promise<void> {
  const { error, data } = await getClient()
    .from('task_lists')
    .update({ name: name.trim(), updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('List not found or you do not have permission to rename it.')
}

export async function deleteTaskList(id: string): Promise<void> {
  const { error, data } = await getClient()
    .from('task_lists')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('List not found or you do not have permission to delete it.')
}

export async function createTaskItem(listId: string, title: string): Promise<TaskItem> {
  const { data, error } = await getClient()
    .from('task_items')
    .insert({ list_id: listId, title: title.trim() })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function updateTaskItem(
  id: string,
  changes: Pick<Database['public']['Tables']['task_items']['Update'], 'title' | 'is_completed'>,
): Promise<void> {
  const { error, data } = await getClient()
    .from('task_items')
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Item not found or you do not have permission to update it.')
}

export async function deleteTaskItem(id: string): Promise<void> {
  const { error, data } = await getClient()
    .from('task_items')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Item not found or you do not have permission to delete it.')
}
