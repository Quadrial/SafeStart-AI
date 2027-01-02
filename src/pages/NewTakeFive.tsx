import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpFromLine,
  Camera,
  Check,
  CloudFog,
  LoaderCircle,
  Mountain,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  Truck,
  Upload,
  Users,
  Volume2,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, ComponentType, DragEvent, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import {
  buildHazardsFromCategories,
  createCustomHazardPromptTemplate,
  GMC_DEPARTMENTS,
  HAZARD_PROMPTS,
  SITE_LOCATIONS,
} from '../data/hazardLibrary'
import { evaluateHazardRating, summarizeAssessmentHazards } from '../data/riskMatrixRules'
import {
  fetchAssessmentsFromDb,
  logAiPromptToDb,
  saveAssessmentToDb,
} from '../services/assessmentService'
import {
  createUserContextOption,
  deleteUserContextOption,
  fetchUserContextOptions,
  updateUserContextOption,
} from '../services/contextOptionService'
import {
  generateControlsAndToolboxTalk,
  scanPhotoForHazards,
} from '../services/geminiService'
import type { CapturedPromptLog } from '../services/geminiService'
import type {
  ContextOptionKind,
  HazardCategory,
  HazardItem,
  PromptResponse,
  SiteLocation,
  TakeFiveAssessment,
  UserContextOption,
} from '../types'
import { compressImageFile } from '../utils/imageUtils'
import {
  clearDraft,
  generateReferenceCode,
  loadDraft,
  saveDraft,
} from '../utils/storage'

const CATEGORY_ICONS: Partial<Record<HazardCategory, ComponentType<{ className?: string }>>> = {
  'Energy Sources': ShieldAlert,
  'Moving Vehicles': Truck,
  'Ground Conditions': Mountain,
  Dust: CloudFog,
  Noise: Volume2,
  'Working at Height': ArrowUpFromLine,
  'Electrical Work': Zap,
  'Nearby People': Users,
}

const STEPS = [
  { id: 1, title: 'Context', subtitle: 'Site & task' },
  { id: 2, title: 'Hazards', subtitle: 'Quick prompts' },
  { id: 3, title: 'Photo & Notes', subtitle: 'Scan & review' },
] as const

export function NewTakeFive() {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const initialDraft = loadDraft()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [startedAt] = useState<string>(() => {
    const raw = initialDraft?.startedAt
    const parsed = raw ? Date.parse(raw) : Number.NaN
    const maxAgeMs = 2 * 60 * 60 * 1000 // Reset stale draft timer after 2 hours
    if (!Number.isFinite(parsed) || Date.now() - parsed > maxAgeMs || parsed > Date.now()) {
      return new Date().toISOString()
    }
    return raw as string
  })

  const [department, setDepartment] = useState(initialDraft?.department ?? GMC_DEPARTMENTS[1])
  const [location, setLocation] = useState<SiteLocation>(initialDraft?.location ?? 'Haul Road')
  const [shift, setShift] = useState<'Day Shift' | 'Night Shift'>(
    initialDraft?.shift ?? 'Day Shift',
  )
  const [crewLead, setCrewLead] = useState(initialDraft?.crewLead ?? '')
  const [task, setTask] = useState(initialDraft?.task ?? '')
  const [equipment, setEquipment] = useState(initialDraft?.equipment ?? '')

  const [selectedCategories, setSelectedCategories] = useState<HazardCategory[]>(
    initialDraft?.selectedCategories ?? [],
  )
  const [promptResponses, setPromptResponses] = useState<
    Partial<Record<HazardCategory, PromptResponse>>
  >(initialDraft?.promptResponses ?? {})
  const [notes, setNotes] = useState(initialDraft?.notes ?? '')
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(initialDraft?.photoDataUrl)
  const [photoBase64, setPhotoBase64] = useState<string>('')
  const [photoMimeType, setPhotoMimeType] = useState<string>('image/jpeg')
  const [photoFileName, setPhotoFileName] = useState<string | undefined>(
    initialDraft?.photoFileName,
  )

  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'department' | 'crewLead' | 'task' | 'equipment', string>>
  >({})
  const [contextOptions, setContextOptions] = useState<UserContextOption[]>([])
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [contextOptionError, setContextOptionError] = useState<string | null>(null)
  const [optionFormType, setOptionFormType] = useState<ContextOptionKind | null>(null)
  const [optionName, setOptionName] = useState('')
  const [optionDescription, setOptionDescription] = useState('')
  const [editingOptionId, setEditingOptionId] = useState<string | null>(null)
  const [optionToDelete, setOptionToDelete] = useState<UserContextOption | null>(null)
  const [deletingOptionId, setDeletingOptionId] = useState<string | null>(null)
  const [savingOption, setSavingOption] = useState(false)

  const customHazardPrompts = useMemo(
    () =>
      contextOptions
        .filter((option) => option.option_type === 'hazard_prompt')
        .map((option) => createCustomHazardPromptTemplate(option.name, option.description)),
    [contextOptions],
  )
  const hazardPrompts = useMemo(
    () => [...HAZARD_PROMPTS, ...customHazardPrompts],
    [customHazardPrompts],
  )

  useEffect(() => {
    let active = true
    void fetchUserContextOptions()
      .then((options) => {
        if (active) setContextOptions(options)
      })
      .catch((err: unknown) => {
        if (active) {
          setContextOptionError(
            err instanceof Error ? err.message : 'Unable to load your custom context options.',
          )
        }
      })
      .finally(() => {
        if (active) setOptionsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    saveDraft({
      department,
      location,
      task,
      equipment,
      shift,
      crewLead,
      selectedCategories,
      promptResponses,
      notes,
      photoDataUrl,
      photoFileName,
      startedAt,
    })
  }, [
    department,
    location,
    task,
    equipment,
    shift,
    crewLead,
    selectedCategories,
    promptResponses,
    notes,
    photoDataUrl,
    photoFileName,
    startedAt,
  ])

  function setPromptResponse(category: HazardCategory, response: PromptResponse) {
    setPromptResponses((prev) => ({ ...prev, [category]: response }))
    setSelectedCategories((prev) =>
      response === 'yes'
        ? prev.includes(category)
          ? prev
          : [...prev, category]
        : prev.filter((item) => item !== category),
    )
    setError(null)
  }

  function openOptionForm(kind: ContextOptionKind) {
    setOptionFormType((current) => (current === kind ? null : kind))
    setEditingOptionId(null)
    setOptionName('')
    setOptionDescription('')
    setContextOptionError(null)
  }

  function startEditingOption(option: UserContextOption) {
    setOptionFormType(option.option_type)
    setEditingOptionId(option.id)
    setOptionName(option.name)
    setOptionDescription(option.description)
    setContextOptionError(null)
  }

  function renderOptionActions(option: UserContextOption) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => startEditingOption(option)}
          aria-label={`Edit ${option.name}`}
          title={`Edit ${option.name}`}
          className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setOptionToDelete(option)}
          aria-label={`Delete ${option.name}`}
          title={`Delete ${option.name}`}
          className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </span>
    )
  }

  async function handleSaveContextOption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!optionFormType) return
    const name = optionName.trim()
    const description = optionDescription.trim()
    if (!name) {
      setContextOptionError('Enter a name for this option.')
      return
    }
    if (optionFormType === 'hazard_prompt' && !description) {
      setContextOptionError('Describe the hazard prompt so it is useful during assessment.')
      return
    }
    const builtInNames =
      optionFormType === 'department'
        ? GMC_DEPARTMENTS
        : optionFormType === 'location'
          ? SITE_LOCATIONS.map((site) => site.id)
          : HAZARD_PROMPTS.map((prompt) => prompt.category)
    const isDuplicate = [
      ...builtInNames,
      ...contextOptions
        .filter(
          (option) =>
            option.option_type === optionFormType && option.id !== editingOptionId,
        )
        .map((option) => option.name),
    ].some((existing) => existing.toLocaleLowerCase() === name.toLocaleLowerCase())
    if (isDuplicate) {
      setContextOptionError('That option already exists in this list.')
      return
    }

    setSavingOption(true)
    setContextOptionError(null)
    try {
      const previous = editingOptionId
        ? contextOptions.find((option) => option.id === editingOptionId)
        : undefined
      const saved = editingOptionId
        ? await updateUserContextOption(editingOptionId, { name, description })
        : await createUserContextOption({
            optionType: optionFormType,
            name,
            description,
          })
      setContextOptions((current) =>
        editingOptionId
          ? current.map((option) => (option.id === editingOptionId ? saved : option))
          : [...current, saved],
      )
      if (previous?.option_type === 'department' && department === previous.name) {
        setDepartment(saved.name)
      }
      if (previous?.option_type === 'location' && location === previous.name) {
        setLocation(saved.name)
      }
      if (previous?.option_type === 'hazard_prompt' && previous.name !== saved.name) {
        setSelectedCategories((current) =>
          current.map((category) => (category === previous.name ? saved.name : category)),
        )
        setPromptResponses((current) => {
          const previousResponse = current[previous.name]
          const next = { ...current }
          delete next[previous.name]
          if (previousResponse !== undefined) next[saved.name] = previousResponse
          return next
        })
      }
      setOptionFormType(null)
      setEditingOptionId(null)
      setOptionName('')
      setOptionDescription('')
    } catch (err) {
      setContextOptionError(
        err instanceof Error
          ? err.message
          : 'Unable to save this option. Check your connection and try again.',
      )
    } finally {
      setSavingOption(false)
    }
  }

  async function handleDeleteContextOption() {
    if (!optionToDelete) return
    const deleted = optionToDelete
    setDeletingOptionId(deleted.id)
    setContextOptionError(null)
    try {
      await deleteUserContextOption(deleted.id)
      setContextOptions((current) => current.filter((option) => option.id !== deleted.id))
      if (deleted.option_type === 'department' && department === deleted.name) {
        setDepartment(GMC_DEPARTMENTS[1])
      }
      if (deleted.option_type === 'location' && location === deleted.name) {
        setLocation('Haul Road')
      }
      if (deleted.option_type === 'hazard_prompt') {
        setSelectedCategories((current) =>
          current.filter((category) => category !== deleted.name),
        )
        setPromptResponses((current) => {
          const next = { ...current }
          delete next[deleted.name]
          return next
        })
      }
      if (editingOptionId === deleted.id) {
        setEditingOptionId(null)
        setOptionFormType(null)
      }
      setOptionToDelete(null)
    } catch (err) {
      setOptionToDelete(null)
      setContextOptionError(
        err instanceof Error
          ? err.message
          : 'Unable to delete this option. Check your connection and try again.',
      )
    } finally {
      setDeletingOptionId(null)
    }
  }

  function renderOptionForm(kind: ContextOptionKind) {
    if (optionFormType !== kind) return null
    const title =
      kind === 'department'
        ? editingOptionId ? 'Edit department' : 'Add department'
        : kind === 'location'
          ? editingOptionId ? 'Edit location' : 'Add location'
          : editingOptionId ? 'Edit quick hazard prompt' : 'Add quick hazard prompt'
    return (
      <form
        onSubmit={(event) => void handleSaveContextOption(event)}
        className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
      >
        <p className="text-xs font-bold text-slate-800">{title}</p>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700">
            {kind === 'hazard_prompt' ? 'Prompt title *' : 'Name *'}
          </span>
          <input
            autoFocus
            maxLength={80}
            value={optionName}
            onChange={(event) => setOptionName(event.target.value)}
            className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:outline-none"
            required
          />
        </label>
        {kind !== 'department' ? (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700">
              {kind === 'hazard_prompt' ? 'Hazard details *' : 'Description (optional)'}
            </span>
            <textarea
              maxLength={240}
              rows={2}
              value={optionDescription}
              onChange={(event) => setOptionDescription(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-gmc-navy focus:outline-none"
              required={kind === 'hazard_prompt'}
            />
          </label>
        ) : null}
        {kind === 'hazard_prompt' ? (
          <p className="text-xs text-amber-800">
            Added prompts start pending at 3×3 (Medium). Review and adjust the risk matrix for the actual job.
          </p>
        ) : null}
        {contextOptionError ? (
          <p role="alert" className="text-xs font-medium text-red-700">{contextOptionError}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={savingOption || optionsLoading}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-gmc-navy px-3 text-xs font-bold text-white hover:bg-gmc-navy-dark disabled:opacity-60"
          >
            {savingOption ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            {editingOptionId
              ? 'Save changes'
              : kind === 'hazard_prompt'
                ? 'Add Hazard'
                : kind === 'department'
                  ? 'Add Department'
                  : 'Add Location'}
          </button>
          <button
            type="button"
            disabled={savingOption}
            onClick={() => {
              setOptionFormType(null)
              setEditingOptionId(null)
              setOptionName('')
              setOptionDescription('')
              setContextOptionError(null)
            }}
            className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            Cancel
          </button>
        </div>
      </form>
    )
  }

  async function processPhotoFile(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WebP).')
      return
    }
    try {
      setError(null)
      const compressed = await compressImageFile(file)
      setPhotoDataUrl(compressed.dataUrl)
      setPhotoBase64(compressed.base64)
      setPhotoMimeType(compressed.mimeType)
      setPhotoFileName(file.name)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.')
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    void processPhotoFile(event.target.files?.[0])
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragActive(false)
    void processPhotoFile(event.dataTransfer.files?.[0])
  }

  function removePhoto() {
    setPhotoDataUrl(undefined)
    setPhotoBase64('')
    setPhotoFileName(undefined)
  }

  function validateStep1(): boolean {
    const nextErrors: typeof fieldErrors = {}
    if (!department.trim()) nextErrors.department = 'Select a department.'
    if (!crewLead.trim()) nextErrors.crewLead = 'Enter the crew lead name.'
    if (!task.trim()) nextErrors.task = 'Describe the task.'
    if (!equipment.trim()) nextErrors.equipment = 'Enter the equipment or asset ID.'
    setFieldErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      setError('Please complete Department, Crew Lead, Task, and Equipment before continuing.')
      return false
    }
    return true
  }

  function validateStep2(): boolean {
    const unanswered = hazardPrompts.filter((prompt) => !promptResponses[prompt.category]).length
    if (unanswered > 0) {
      setError(`Answer all ${unanswered} remaining hazard prompt(s) before continuing.`)
      return false
    }
    return true
  }

  function handleNext() {
    setError(null)
    if (step === 1 && !validateStep1()) return
    if (step === 2 && !validateStep2()) return
    setStep((prev) => (prev === 1 ? 2 : 3))
  }

  async function handleSubmit() {
    setError(null)
    if (!validateStep1()) {
      setStep(1)
      return
    }
    if (!validateStep2()) {
      setStep(2)
      return
    }

    setSubmitting(true)
    try {
      const id = `gmc-${Date.now()}`
      const existingAssessments = await fetchAssessmentsFromDb()
      const promptHazards = buildHazardsFromCategories(
        selectedCategories,
        task,
        location,
        id,
        customHazardPrompts,
      )

      let aiHazards: HazardItem[] = []
      let aiScanUsed = false
      let aiScanFallback = false
      const promptLogsToSave: CapturedPromptLog[] = []

      if (photoDataUrl) {
        aiScanUsed = true
        const base64 = photoBase64 || photoDataUrl.split(',')[1] || ''
        const scanResult = await scanPhotoForHazards({
          base64Image: base64,
          mimeType: photoMimeType,
          department: department.trim(),
          location,
          shift,
          crewLead: crewLead.trim(),
          task: task.trim(),
          equipment: equipment.trim(),
          selectedCategories,
          promptResponses,
          notes: notes.trim(),
          photoFileName,
          photoAttached: true,
        })
        aiScanFallback = scanResult.usedFallback
        promptLogsToSave.push(scanResult.promptLog)
        aiHazards = scanResult.hazards.map((detected, index) => {
          const evaluated = evaluateHazardRating(
            detected.suggestedLikelihood,
            detected.suggestedSeverity,
          )
          return {
            id: `${id}-ai-${index + 1}`,
            title: detected.title,
            category: detected.category,
            likelihood: evaluated.likelihood,
            severity: evaluated.severity,
            score: evaluated.score,
            riskLevel: evaluated.riskLevel,
            reason: detected.reason,
            source: 'ai-photo',
            reviewStatus: 'pending',
          }
        })
      }

      const allHazards = [...aiHazards, ...promptHazards]
      const generated = await generateControlsAndToolboxTalk({
        department: department.trim(),
        location,
        shift,
        crewLead: crewLead.trim(),
        task: task.trim(),
        equipment: equipment.trim(),
        selectedCategories,
        promptResponses,
        notes: notes.trim(),
        photoFileName,
        photoAttached: Boolean(photoDataUrl),
        hazards: allHazards,
        customTemplates: customHazardPrompts,
      })
      promptLogsToSave.push(generated.promptLog)

      const completedAt = new Date().toISOString()
      const elapsedSeconds = Math.round(
        (new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000,
      )
      const durationSeconds = Math.max(
        30,
        Math.min(3600, Number.isFinite(elapsedSeconds) ? elapsedSeconds : 30),
      )
      const summary = summarizeAssessmentHazards(allHazards, false)

      const assessment: TakeFiveAssessment = {
        id,
        referenceCode: generateReferenceCode(existingAssessments),
        department: department.trim(),
        location,
        task: task.trim(),
        equipment: equipment.trim(),
        shift,
        crewLead: crewLead.trim(),
        notes: notes.trim(),
        selectedCategories,
        promptResponses,
        photoDataUrl,
        photoFileName,
        hazards: allHazards,
        controls: generated.controls,
        controlsSource: generated.usedFallback ? 'library' : 'gemini',
        toolboxTalk: generated.toolboxTalk,
        aiSummary: generated.aiSummary,
        status: summary.status,
        highestConfirmedLevel: summary.highestConfirmedLevel,
        highestConfirmedScore: summary.highestConfirmedScore,
        stopWorkTriggered: summary.stopWorkTriggered,
        startedAt,
        completedAt,
        completionDurationSeconds: durationSeconds,
        aiScanUsed,
        aiScanFallback,
      }

      const saved = await saveAssessmentToDb(assessment)
      for (const log of promptLogsToSave) {
        await logAiPromptToDb({
          assessmentId: saved.id,
          interactionType: log.interactionType,
          model: log.model,
          promptText: log.promptText,
          responseText: log.responseText,
          usedFallback: log.usedFallback,
          photoAttached: log.photoAttached,
          errorMessage: log.errorMessage,
        })
      }
      clearDraft()
      navigate(`/assessments/${saved.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create Take Five assessment.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Start New Take Five
        </h1>
        <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
          Complete in under 3 minutes before starting work at GMC Nsuta.
        </p>
      </div>

      {/* Stepper */}
      <p className="text-right text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
        Step {step} of 3 · {STEPS[step - 1].title}
      </p>
      <ol className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-white p-2 sm:gap-3 sm:p-3">
        {STEPS.map((item) => {
          const isCurrent = step === item.id
          const isCompleted = step > item.id
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  if (item.id < step) setStep(item.id)
                  else if (item.id === 2 && validateStep1()) setStep(2)
                  else if (item.id === 3 && validateStep1() && validateStep2()) setStep(3)
                }}
                className={`flex min-h-12 w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors sm:px-3 ${
                  isCurrent
                    ? 'bg-gmc-dark text-white'
                    : isCompleted
                      ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-slate-50 text-slate-500'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    isCurrent
                      ? 'bg-gmc-navy text-white'
                      : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : item.id}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold sm:text-sm">{item.title}</span>
                  <span
                    className={`hidden truncate text-[11px] sm:block ${
                      isCurrent ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {item.subtitle}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}

      {/* Form Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6">
        {optionsLoading ? (
          <p className="mb-4 text-xs text-slate-500">Loading your personal context options…</p>
        ) : null}
        {contextOptionError && !optionFormType ? (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {contextOptionError}
          </div>
        ) : null}
        {step === 1 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">1. Job Context</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Tell us where the work is happening and what equipment is involved.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="block space-y-1.5">
                <span className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
                  <label htmlFor="department">Department *</label>
                  <button
                    type="button"
                    onClick={() => openOptionForm('department')}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-gmc-navy hover:bg-gmc-navy-soft"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add
                  </button>
                </span>
                <select
                  id="department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
                >
                  {GMC_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                  {contextOptions
                    .filter((option) => option.option_type === 'department')
                    .map((option) => (
                      <option key={option.id} value={option.name}>
                        {option.name}
                      </option>
                    ))}
                </select>
                {contextOptions
                  .filter((option) => option.option_type === 'department')
                  .map((option) => (
                    <div
                      key={option.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                    >
                      <span className="min-w-0 truncate text-xs text-slate-700">{option.name}</span>
                      {renderOptionActions(option)}
                    </div>
                  ))}
                {renderOptionForm('department')}
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700">Crew Lead / Name *</span>
                <input
                  type="text"
                  value={crewLead}
                  onChange={(e) => {
                    setCrewLead(e.target.value)
                    setFieldErrors((prev) => ({ ...prev, crewLead: undefined }))
                    setError(null)
                  }}
                  placeholder="e.g. Kwame Mensah"
                  aria-invalid={Boolean(fieldErrors.crewLead)}
                  className={`min-h-12 w-full rounded-xl border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none ${
                    fieldErrors.crewLead ? 'border-red-400' : 'border-slate-300'
                  }`}
                />
                {fieldErrors.crewLead ? (
                  <p className="text-xs font-medium text-red-700">{fieldErrors.crewLead}</p>
                ) : null}
              </label>
            </div>

            <div className="space-y-2">
              <span className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
                Location *
                <button
                  type="button"
                  onClick={() => openOptionForm('location')}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-gmc-navy hover:bg-gmc-navy-soft"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </span>
              <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3">
                {[
                  ...SITE_LOCATIONS,
                  ...contextOptions
                    .filter((option) => option.option_type === 'location')
                    .map((option) => ({
                      id: option.name,
                      label: option.name,
                      description: option.description || 'Personal location',
                    })),
                ].map((site) => {
                  const active = location === site.id
                  return (
                    <button
                      key={site.id}
                      type="button"
                      onClick={() => setLocation(site.id)}
                      className={`min-h-14 rounded-xl border p-3 text-left transition-all ${
                        active
                          ? 'border-gmc-navy bg-gmc-navy-soft ring-1 ring-gmc-navy'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="block text-sm font-bold text-slate-900">{site.label}</span>
                      <span className="mt-0.5 block text-[11px] leading-tight text-slate-500">
                        {site.description}
                      </span>
                    </button>
                  )
                })}
              </div>
              {contextOptions
                .filter((option) => option.option_type === 'location')
                .map((option) => (
                  <div
                    key={option.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                  >
                    <span className="min-w-0 truncate text-xs text-slate-700">{option.name}</span>
                    {renderOptionActions(option)}
                  </div>
                ))}
              {renderOptionForm('location')}
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">Shift</span>
              <div className="grid grid-cols-2 gap-2">
                {(['Day Shift', 'Night Shift'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setShift(option)}
                    className={`min-h-11 rounded-xl border text-sm font-semibold transition-colors ${
                      shift === option
                        ? 'border-gmc-dark bg-gmc-dark text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Task Description *</span>
              <input
                type="text"
                value={task}
                onChange={(e) => {
                  setTask(e.target.value)
                  setFieldErrors((prev) => ({ ...prev, task: undefined }))
                  setError(null)
                }}
                placeholder="e.g. Rear inner tyre change on haul truck near active haul lane"
                aria-invalid={Boolean(fieldErrors.task)}
                className={`min-h-12 w-full rounded-xl border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none ${
                  fieldErrors.task ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {fieldErrors.task ? (
                <p className="text-xs font-medium text-red-700">{fieldErrors.task}</p>
              ) : null}
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Equipment / Asset ID *</span>
              <input
                type="text"
                value={equipment}
                onChange={(e) => {
                  setEquipment(e.target.value)
                  setFieldErrors((prev) => ({ ...prev, equipment: undefined }))
                  setError(null)
                }}
                placeholder="e.g. CAT 777 Dump Truck (#HT-14)"
                aria-invalid={Boolean(fieldErrors.equipment)}
                className={`min-h-12 w-full rounded-xl border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none ${
                  fieldErrors.equipment ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {fieldErrors.equipment ? (
                <p className="text-xs font-medium text-red-700">{fieldErrors.equipment}</p>
              ) : null}
            </label>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">2. Quick Hazard Prompts</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Tap every hazard you can see or expect during this task.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openOptionForm('hazard_prompt')}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-gmc-navy-border bg-gmc-navy-soft px-2.5 text-xs font-bold text-gmc-navy"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add prompt
                </button>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {selectedCategories.length} selected
                </span>
              </div>
            </div>

            {renderOptionForm('hazard_prompt')}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
              {hazardPrompts.map((prompt) => {
                const Icon = CATEGORY_ICONS[prompt.category] ?? ShieldAlert
                const response = promptResponses[prompt.category]
                const active = response === 'yes'
                const customOption = contextOptions.find(
                  (option) =>
                    option.option_type === 'hazard_prompt' && option.name === prompt.category,
                )
                return (
                  <article
                    key={prompt.category}
                    className={`ui-enter rounded-xl border p-3.5 transition-all ${
                      active
                        ? 'border-gmc-navy bg-gmc-navy-soft ring-1 ring-gmc-navy'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                          active ? 'bg-gmc-navy text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">{prompt.category}</span>
                          {customOption ? renderOptionActions(customOption) : null}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-slate-500">
                          {prompt.shortPrompt}
                        </span>
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-1.5" aria-label={`${prompt.category} response`}>
                      {(['yes', 'no', 'skipped'] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setPromptResponse(prompt.category, option)}
                          className={`min-h-10 rounded-lg border text-xs font-bold capitalize transition-colors ${
                            response === option
                              ? option === 'yes'
                                ? 'border-red-600 bg-red-600 text-white'
                                : option === 'no'
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-600 bg-slate-600 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {option === 'skipped' ? 'Skipped' : option === 'yes' ? 'Yes' : 'No'}
                        </button>
                      ))}
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                3. Work-Area Photo &amp; Field Notes
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Optional: add a photo for hazard scanning. All detected hazards remain pending until
                you tap Confirm or Reject.
              </p>
            </div>

            {photoDataUrl ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <div className="relative aspect-video w-full bg-slate-900">
                  <img
                    src={photoDataUrl}
                    alt="Uploaded work area preview"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <p className="truncate text-xs font-medium text-slate-700">
                    {photoFileName ?? 'Work-area photo ready'}
                  </p>
                  <button
                    type="button"
                    onClick={removePhoto}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors sm:p-8 ${
                  dragActive
                    ? 'border-gmc-navy bg-gmc-navy-soft'
                    : 'border-slate-300 bg-slate-50/70'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-slate-600 shadow-xs">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Drop a photo here or capture on mobile
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Automatically resized to fit browser storage
                </p>

                <div className="mt-4 grid w-full max-w-sm grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    Take Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Choose File
                  </button>
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Short Field Notes</span>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Weather, traffic density, ground condition, or radio channel details..."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
              />
            </label>

            <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
              <p className="font-semibold text-slate-900">Included in this safety review:</p>
              <p>
                <span className="font-medium text-slate-800">{department}</span> · {location} ·{' '}
                {shift} · {equipment || 'No equipment'}
              </p>
              <p className="truncate">{task || 'No task description entered'}</p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <span className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                  {selectedCategories.length} hazard(s) flagged
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                  {Object.values(promptResponses).filter((v) => v === 'skipped').length} skipped
                </span>
                {notes.trim() ? (
                  <span className="rounded-md bg-white px-2 py-0.5 font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                    Field notes attached
                  </span>
                ) : null}
                {photoDataUrl ? (
                  <span className="rounded-md bg-gmc-navy-soft px-2 py-0.5 font-semibold text-gmc-navy">
                    Photo attached
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {/* Wizard Navigation Footer */}
        <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom,0px))] z-20 -mx-4 mt-6 flex flex-col-reverse gap-2.5 border-t border-slate-200 bg-white/95 px-4 pt-4 pb-3 backdrop-blur-xs sm:relative sm:bottom-auto sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:bg-transparent sm:px-0 sm:pb-0 lg:pb-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setError(null)
                setStep((prev) => (prev === 3 ? 2 : 1))
              }}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gmc-dark px-6 text-sm font-bold text-white hover:bg-black sm:w-auto"
            >
              Next Step
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gmc-navy px-6 text-sm font-bold text-white shadow-xs hover:bg-gmc-navy-dark disabled:opacity-60 sm:w-auto"
            >
              {submitting ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? 'Analyzing Take Five...' : 'Generate Assessment'}
            </button>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={optionToDelete !== null}
        title={`Delete ${optionToDelete?.name ?? 'custom option'}?`}
        description={
          optionToDelete
            ? `This removes the custom ${optionToDelete.option_type.replace('_', ' ')} from your account. ${
                optionToDelete.option_type === 'hazard_prompt'
                  ? 'If selected, it will also be removed from this draft.'
                  : 'If selected in this draft, the built-in default will be selected instead.'
              } Existing assessments will not be changed.`
            : ''
        }
        confirmLabel="Delete option"
        busy={deletingOptionId !== null}
        onConfirm={() => void handleDeleteContextOption()}
        onCancel={() => {
          if (deletingOptionId === null) setOptionToDelete(null)
        }}
      />
    </div>
  )
}
