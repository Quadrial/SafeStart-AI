import {
  Check,
  Circle,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState, FeedbackNotice, LoadingState } from '../components/UiStates'
import {
  createTaskItem,
  createTaskList,
  deleteTaskItem,
  deleteTaskList,
  fetchTaskLists,
  renameTaskList,
  updateTaskItem,
} from '../services/taskListService'
import type { TaskItem, TaskList } from '../services/taskListService'

type ItemFilter = 'all' | 'open' | 'completed'
type DeleteRequest = { kind: 'list'; list: TaskList } | { kind: 'item'; item: TaskItem }

function getErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : 'The requested change could not be saved.'
  if (message.toLowerCase().includes('duplicate key')) {
    return 'You already have a list with that name. Choose a different name.'
  }
  return message
}

export function TaskLists() {
  const [lists, setLists] = useState<TaskList[]>([])
  const [selectedListId, setSelectedListId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [newListName, setNewListName] = useState('')
  const [newItemTitle, setNewItemTitle] = useState('')
  const [editingListId, setEditingListId] = useState<string | null>(null)
  const [editingListName, setEditingListName] = useState('')
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [editingItemTitle, setEditingItemTitle] = useState('')
  const [itemFilter, setItemFilter] = useState<ItemFilter>('all')
  const [deleteRequest, setDeleteRequest] = useState<DeleteRequest | null>(null)

  useEffect(() => {
    let active = true
    void fetchTaskLists()
      .then((loaded) => {
        if (!active) return
        setLists(loaded)
        setSelectedListId((current) =>
          current && loaded.some((list) => list.id === current) ? current : loaded[0]?.id ?? null,
        )
      })
      .catch((caught: unknown) => {
        if (active) setError(getErrorMessage(caught))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const selectedList = lists.find((list) => list.id === selectedListId) ?? null
  const visibleItems = useMemo(
    () =>
      (selectedList?.items ?? []).filter((item) => {
        if (itemFilter === 'open') return !item.is_completed
        if (itemFilter === 'completed') return item.is_completed
        return true
      }),
    [itemFilter, selectedList],
  )

  function applyItem(itemId: string, transform: (item: TaskItem) => TaskItem) {
    setLists((current) =>
      current.map((list) => ({
        ...list,
        items: list.items.map((item) => (item.id === itemId ? transform(item) : item)),
      })),
    )
  }

  async function handleCreateList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!newListName.trim()) {
      setError('Enter a name for the new list.')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const list = await createTaskList(newListName)
      setLists((current) => [list, ...current])
      setSelectedListId(list.id)
      setEditingItemId(null)
      setEditingItemTitle('')
      setNewListName('')
      setNotice(`Created “${list.name}”.`)
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  async function handleRenameList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingListId || !editingListName.trim()) {
      setError('List name cannot be empty.')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await renameTaskList(editingListId, editingListName)
      setLists((current) =>
        current.map((list) =>
          list.id === editingListId ? { ...list, name: editingListName.trim() } : list,
        ),
      )
      setNotice('List renamed.')
      setEditingListId(null)
      setEditingListName('')
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteRequest) return
    const request = deleteRequest
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (request.kind === 'list') {
        await deleteTaskList(request.list.id)
        const remainingLists = lists.filter((entry) => entry.id !== request.list.id)
        setLists(remainingLists)
        setSelectedListId((current) =>
          current === request.list.id ? (remainingLists[0]?.id ?? null) : current,
        )
        if (editingListId === request.list.id) {
          setEditingListId(null)
          setEditingListName('')
        }
        if (editingItemId && request.list.items.some((entry) => entry.id === editingItemId)) {
          setEditingItemId(null)
          setEditingItemTitle('')
        }
        setNotice(`Deleted “${request.list.name}”.`)
      } else {
        await deleteTaskItem(request.item.id)
        setLists((current) =>
          current.map((list) => ({
            ...list,
            items: list.items.filter((entry) => entry.id !== request.item.id),
          })),
        )
        if (editingItemId === request.item.id) {
          setEditingItemId(null)
          setEditingItemTitle('')
        }
        setNotice('Task deleted.')
      }
      setDeleteRequest(null)
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  async function handleCreateItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedList) return
    if (!newItemTitle.trim()) {
      setError('Enter a task before adding it.')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const item = await createTaskItem(selectedList.id, newItemTitle)
      setLists((current) =>
        current.map((list) =>
          list.id === selectedList.id ? { ...list, items: [...list.items, item] } : list,
        ),
      )
      setNewItemTitle('')
      setNotice('Task added.')
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingItemId || !editingItemTitle.trim()) {
      setError('Task description cannot be empty.')
      return
    }
    const item = selectedList?.items.find((entry) => entry.id === editingItemId)
    if (!item) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await updateTaskItem(item.id, { title: editingItemTitle.trim() })
      applyItem(item.id, (current) => ({ ...current, title: editingItemTitle.trim() }))
      setEditingItemId(null)
      setEditingItemTitle('')
      setNotice('Task updated.')
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleItem(item: TaskItem) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await updateTaskItem(item.id, { is_completed: !item.is_completed })
      applyItem(item.id, (current) => ({ ...current, is_completed: !current.is_completed }))
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState label="Loading your lists from secure storage..." />

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-gmc-navy">Personal workspace</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">My Lists</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Organize work tasks into private lists. Only your signed-in account can access these lists and items.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-600/20">
          <span className="h-2 w-2 rounded-full bg-emerald-600" />
          Synced securely
        </span>
      </header>

      {error ? <FeedbackNotice kind="error" title="Could not save your change">{error}</FeedbackNotice> : null}
      {notice ? <FeedbackNotice kind="success" title={notice} /> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.6fr)]">
        <aside className="space-y-3">
          <form onSubmit={(event) => void handleCreateList(event)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <label htmlFor="new-list-name" className="text-sm font-bold text-slate-900">Create a list</label>
            <div className="mt-2 flex gap-2">
              <input
                id="new-list-name"
                value={newListName}
                onChange={(event) => setNewListName(event.target.value)}
                maxLength={80}
                placeholder="e.g. Shift handover"
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm focus:border-gmc-navy focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                aria-label="Create list"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-gmc-navy text-white hover:bg-gmc-navy-dark disabled:opacity-60"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {lists.map((list) => {
              const openCount = list.items.filter((item) => !item.is_completed).length
              const selected = list.id === selectedListId
              return (
                <article
                  key={list.id}
                  className={`rounded-xl border bg-white p-3 transition-colors ${
                    selected ? 'border-gmc-navy ring-1 ring-gmc-navy' : 'border-slate-200'
                  }`}
                >
                  {editingListId === list.id ? (
                    <form onSubmit={(event) => void handleRenameList(event)} className="flex gap-2">
                      <input
                        autoFocus
                        value={editingListName}
                        onChange={(event) => setEditingListName(event.target.value)}
                        maxLength={80}
                        aria-label="New list name"
                        className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 text-sm"
                      />
                      <button type="submit" disabled={busy} aria-label="Save list name" className="rounded-lg bg-emerald-600 px-2 text-white">
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => { setEditingListId(null); setEditingListName('') }} aria-label="Cancel rename" className="rounded-lg border px-2 text-slate-600">
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedListId(list.id)
                          setEditingItemId(null)
                          setEditingItemTitle('')
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block truncate text-sm font-bold text-slate-900">{list.name}</span>
                        <span className="mt-1 block text-xs text-slate-500">
                          {openCount} open · {list.items.length} total
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingListName(list.name)
                          setEditingListId(list.id)
                          setError(null)
                        }}
                        aria-label={`Rename ${list.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteRequest({ kind: 'list', list })}
                        aria-label={`Delete ${list.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
          {lists.length === 0 ? (
            <EmptyState title="No lists yet" description="Create a list to start organizing your tasks." />
          ) : null}
        </aside>

        <section className="min-h-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6">
          {selectedList ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
                    <ListChecks className="h-4 w-4 text-gmc-navy" aria-hidden="true" />
                    Private task list
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">{selectedList.name}</h2>
                </div>
                <div className="rounded-xl bg-gmc-navy-soft px-3 py-2 text-right">
                  <p className="text-lg font-bold text-gmc-navy">
                    {selectedList.items.filter((item) => !item.is_completed).length}
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-gmc-navy">Open</p>
                </div>
              </div>

              <form onSubmit={(event) => void handleCreateItem(event)} className="mt-5 flex gap-2">
                <input
                  value={newItemTitle}
                  onChange={(event) => setNewItemTitle(event.target.value)}
                  maxLength={160}
                  placeholder="Add a task to this list..."
                  aria-label="New task"
                  className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gmc-navy px-4 text-sm font-bold text-white hover:bg-gmc-navy-dark disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Add</span>
                </button>
              </form>

              <div className="mt-5 flex flex-wrap gap-2" aria-label="Filter tasks">
                {([
                  ['all', 'All tasks'],
                  ['open', 'Open'],
                  ['completed', 'Completed'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setItemFilter(key)}
                    className={`min-h-9 rounded-lg px-3 text-xs font-bold ${
                      itemFilter === key ? 'bg-gmc-dark text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {visibleItems.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title={itemFilter === 'completed' ? 'No completed tasks' : 'Nothing here yet'}
                    description={itemFilter === 'open' ? 'All tasks in this list are complete.' : 'Add a task above to get started.'}
                  />
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {visibleItems.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleItem(item)}
                        disabled={busy}
                        aria-label={item.is_completed ? `Reopen ${item.title}` : `Complete ${item.title}`}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          item.is_completed ? 'bg-emerald-100 text-emerald-700' : 'text-slate-400 hover:bg-slate-100 hover:text-gmc-navy'
                        }`}
                      >
                        {item.is_completed ? <Check className="h-5 w-5" aria-hidden="true" /> : <Circle className="h-5 w-5" aria-hidden="true" />}
                      </button>
                      {editingItemId === item.id ? (
                        <form onSubmit={(event) => void handleSaveItem(event)} className="flex min-w-0 flex-1 gap-2">
                          <input
                            autoFocus
                            value={editingItemTitle}
                            onChange={(event) => setEditingItemTitle(event.target.value)}
                            maxLength={160}
                            aria-label="Edit task"
                            className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-2 text-sm"
                          />
                          <button type="submit" disabled={busy} aria-label="Save task" className="rounded-lg bg-emerald-600 px-2 text-white">
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button type="button" onClick={() => { setEditingItemId(null); setEditingItemTitle('') }} aria-label="Cancel edit" className="rounded-lg border px-2 text-slate-600">
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <span className={`min-w-0 flex-1 text-sm ${item.is_completed ? 'text-slate-400 line-through' : 'font-medium text-slate-800'}`}>
                            {item.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItemId(item.id)
                              setEditingItemTitle(item.title)
                              setError(null)
                            }}
                            aria-label={`Edit ${item.title}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteRequest({ kind: 'item', item })}
                            aria-label={`Delete ${item.title}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <div className="flex min-h-64 items-center justify-center">
              <EmptyState title="Choose or create a list" description="Your personal task lists will appear here." />
            </div>
          )}
        </section>
      </div>
      <ConfirmDialog
        open={deleteRequest !== null}
        title={deleteRequest?.kind === 'list' ? `Delete “${deleteRequest.list.name}”?` : 'Delete this task?'}
        description={
          deleteRequest?.kind === 'list'
            ? `This permanently deletes the list and its ${deleteRequest.list.items.length} task(s). This action cannot be undone.`
            : deleteRequest
              ? `“${deleteRequest.item.title}” will be permanently deleted. This action cannot be undone.`
              : ''
        }
        confirmLabel={deleteRequest?.kind === 'list' ? 'Delete list' : 'Delete task'}
        busy={busy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!busy) setDeleteRequest(null)
        }}
      />
    </div>
  )
}
