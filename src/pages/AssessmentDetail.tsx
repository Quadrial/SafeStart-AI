import {
  AlertOctagon,
  ArrowLeft,
  CheckCircle2,
  FileDown,
  MessageSquareText,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { HazardCard } from '../components/HazardCard'
import { RiskBadge, StatusBadge } from '../components/RiskBadge'
import { RiskMatrix } from '../components/RiskMatrix'
import { FeedbackNotice } from '../components/UiStates'
import { HAZARD_PROMPTS } from '../data/hazardLibrary'
import { evaluateHazardRating } from '../data/riskMatrixRules'
import type {
  ControlLevel,
  HazardCategory,
  HazardItem,
  HazardReviewStatus,
  RatingScale,
  TakeFiveAssessment,
} from '../types'
import { exportAssessmentPdf } from '../utils/pdfExport'
import { formatDuration, getAssessmentById, upsertAssessment } from '../utils/storage'

const CONTROL_LEVELS: {
  key: ControlLevel
  label: string
  borderClass: string
  pillClass: string
}[] = [
  {
    key: 'Eliminate',
    label: '1. Eliminate (Most effective)',
    borderClass: 'border-l-emerald-600',
    pillClass: 'bg-emerald-50 text-emerald-800',
  },
  {
    key: 'Substitute',
    label: '2. Substitute',
    borderClass: 'border-l-teal-600',
    pillClass: 'bg-teal-50 text-teal-800',
  },
  {
    key: 'Engineer',
    label: '3. Engineering Controls',
    borderClass: 'border-l-blue-600',
    pillClass: 'bg-blue-50 text-blue-800',
  },
  {
    key: 'Admin',
    label: '4. Administrative Controls',
    borderClass: 'border-l-amber-600',
    pillClass: 'bg-amber-50 text-amber-900',
  },
  {
    key: 'PPE',
    label: '5. PPE (Last line of defense)',
    borderClass: 'border-l-slate-600',
    pillClass: 'bg-slate-100 text-slate-800',
  },
]

export function AssessmentDetail() {
  const { id } = useParams<{ id: string }>()
  const [assessment, setAssessment] = useState<TakeFiveAssessment | undefined>(() =>
    id ? getAssessmentById(id) : undefined,
  )
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(() => {
    const found = id ? getAssessmentById(id) : undefined
    if (!found || found.hazards.length === 0) return null
    return [...found.hazards].sort((a, b) => b.score - a.score)[0].id
  })
  const [activeTab, setActiveTab] = useState<'controls' | 'toolbox'>('controls')
  const [supervisorName, setSupervisorName] = useState<string>(() => assessment?.supervisorName ?? '')
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null)
  const [hazardFilter, setHazardFilter] = useState<'all' | HazardReviewStatus>('all')

  const [showAddHazard, setShowAddHazard] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState<HazardCategory>('Moving Vehicles')
  const [newReason, setNewReason] = useState('')

  if (!assessment) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">Assessment not found</h1>
        <p className="mt-1 text-sm text-slate-600">
          This Take Five record may have been cleared from browser storage.
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Return to Dashboard
        </Link>
      </div>
    )
  }

  function persist(next: TakeFiveAssessment) {
    const list = upsertAssessment(next)
    const saved = list.find((item) => item.id === next.id)
    if (saved) setAssessment(saved)
  }

  function handleReviewChange(hazardId: string, nextStatus: HazardReviewStatus) {
    if (!assessment) return
    setFeedback(null)
    const updatedHazards = assessment.hazards.map((h) =>
      h.id === hazardId ? { ...h, reviewStatus: nextStatus } : h,
    )
    persist({ ...assessment, hazards: updatedHazards })
  }

  function handleMatrixSelect(likelihood: RatingScale, severity: RatingScale) {
    if (!assessment || !selectedHazardId) return
    setFeedback(null)
    const evaluated = evaluateHazardRating(likelihood, severity)
    const updatedHazards = assessment.hazards.map((h) =>
      h.id === selectedHazardId
        ? {
            ...h,
            likelihood: evaluated.likelihood,
            severity: evaluated.severity,
            score: evaluated.score,
            riskLevel: evaluated.riskLevel,
          }
        : h,
    )
    persist({ ...assessment, hazards: updatedHazards })
  }

  function handleAddManualHazard() {
    if (!assessment || !newTitle.trim()) return
    const evaluated = evaluateHazardRating(3, 3)
    const newItem: HazardItem = {
      id: `${assessment.id}-manual-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      likelihood: evaluated.likelihood,
      severity: evaluated.severity,
      score: evaluated.score,
      riskLevel: evaluated.riskLevel,
      reason: newReason.trim() || 'Added manually during toolbox review.',
      source: 'manual',
      reviewStatus: 'confirmed',
    }
    persist({ ...assessment, hazards: [newItem, ...assessment.hazards] })
    setSelectedHazardId(newItem.id)
    setNewTitle('')
    setNewReason('')
    setShowAddHazard(false)
    setFeedback({ kind: 'ok', text: 'Manual hazard added and confirmed.' })
  }

  function handleApprove() {
    if (!assessment) return
    const trimmed = supervisorName.trim()
    if (!trimmed) {
      setFeedback({ kind: 'warn', text: 'Enter the Supervisor Name before approving.' })
      return
    }
    const pendingCount = assessment.hazards.filter((h) => h.reviewStatus === 'pending').length
    if (pendingCount > 0) {
      setFeedback({
        kind: 'warn',
        text: `Review all ${pendingCount} pending hazard(s) (Confirm or Reject) before approving.`,
      })
      return
    }
    persist({
      ...assessment,
      supervisorName: trimmed,
      approvedAt: new Date().toISOString(),
    })
    setFeedback({ kind: 'ok', text: `Assessment approved by ${trimmed}.` })
  }

  function handleExportPdf() {
    if (!assessment) return
    try {
      exportAssessmentPdf(assessment)
      setFeedback({ kind: 'ok', text: 'Signed PDF exported.' })
    } catch (err) {
      setFeedback({
        kind: 'warn',
        text: err instanceof Error ? err.message : 'PDF export will be wired in Phase 3.',
      })
    }
  }

  const selectedHazard =
    assessment.hazards.find((h) => h.id === selectedHazardId) ?? assessment.hazards[0]
  const pendingCount = assessment.hazards.filter((h) => h.reviewStatus === 'pending').length
  const confirmedCount = assessment.hazards.filter((h) => h.reviewStatus === 'confirmed').length

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            to="/"
            className="inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Dashboard
          </Link>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="font-mono text-xs font-semibold text-slate-500">
              {assessment.referenceCode}
            </span>
            <StatusBadge status={assessment.status} />
            {assessment.highestConfirmedLevel ? (
              <RiskBadge
                level={assessment.highestConfirmedLevel}
                score={assessment.highestConfirmedScore}
              />
            ) : null}
            {assessment.aiScanUsed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-gmc-navy-soft px-2.5 py-0.5 text-xs font-medium text-gmc-navy ring-1 ring-inset ring-gmc-navy-border">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {assessment.aiScanFallback ? 'Photo Scan (Fallback)' : 'AI Photo Scan'}
              </span>
            ) : null}
          </div>

          <h1 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {assessment.task}
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            {assessment.location} · {assessment.department} · {assessment.equipment} ·{' '}
            {assessment.shift}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Crew Lead: <span className="font-medium text-slate-700">{assessment.crewLead}</span> ·
            Completed in {formatDuration(assessment.completionDurationSeconds)}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportPdf}
          className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 sm:w-auto"
        >
          <FileDown className="h-4 w-4" aria-hidden="true" />
          Export Signed PDF
        </button>
      </div>

      {/* Automatic Red Stop-Work Banner */}
      {assessment.stopWorkTriggered ? (
        <div
          role="alert"
          className="ui-enter flex items-start gap-3 rounded-xl border border-red-700 bg-red-600 p-4 text-white shadow-sm sm:p-5"
        >
          <AlertOctagon className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-wide uppercase">
              Stop-Work Alert Active
            </p>
            <p className="mt-1 text-xs leading-relaxed text-red-50 sm:text-sm">
              Highest confirmed score:{' '}
              <span className="font-bold">{assessment.highestConfirmedScore}/25</span>.
              {' '}Stop work immediately, apply higher-order controls, and notify mine supervision.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setHazardFilter('confirmed')
                  document.getElementById('hazard-review')?.scrollIntoView({ behavior: 'smooth' })
                }}
                className="min-h-9 rounded-lg bg-white px-3 text-xs font-bold text-red-700"
              >
                View confirmed hazards
              </button>
              <span className="inline-flex min-h-9 items-center rounded-lg bg-red-700/60 px-3 text-xs font-semibold">
                {assessment.hazards.filter(
                  (hazard) =>
                    hazard.reviewStatus === 'confirmed' &&
                    (hazard.riskLevel === 'High' || hazard.riskLevel === 'Critical'),
                ).length}{' '}
                high/critical hazard(s)
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {feedback ? (
        <FeedbackNotice
          kind={feedback.kind === 'ok' ? 'success' : 'warning'}
          title={feedback.text}
        />
      ) : null}

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3 xl:gap-6">
        {/* Left Column: Hazards + Controls/Toolbox Tabs */}
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {/* Uploaded Photo Preview (if present) */}
          {assessment.photoDataUrl ? (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600">
                Work-Area Photo {assessment.photoFileName ? `· ${assessment.photoFileName}` : ''}
              </div>
              <div className="aspect-video max-h-80 w-full bg-slate-900">
                <img
                  src={assessment.photoDataUrl}
                  alt="Site hazard photo"
                  className="h-full w-full object-contain"
                />
              </div>
            </section>
          ) : null}

          {/* Hazards List */}
          <section id="hazard-review" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                  Identified Hazards ({assessment.hazards.length})
                </h2>
                <p className="text-xs text-slate-500">
                  {confirmedCount} confirmed · {pendingCount} pending review ·{' '}
                  {assessment.hazards.filter((hazard) => hazard.reviewStatus === 'rejected').length} rejected
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddHazard((prev) => !prev)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Hazard
              </button>
            </div>

            {assessment.hazards.length > 0 ? (
              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Human review progress</span>
                  <span>
                    {assessment.hazards.length - pendingCount} of {assessment.hazards.length} reviewed
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gmc-navy transition-all"
                    style={{
                      width: `${((assessment.hazards.length - pendingCount) / assessment.hazards.length) * 100}%`,
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:flex">
                  {([
                    ['all', 'All'],
                    ['pending', 'Pending'],
                    ['confirmed', 'Confirmed'],
                    ['rejected', 'Rejected'],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setHazardFilter(value)}
                      className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                        hazardFilter === value
                          ? 'bg-gmc-dark text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {showAddHazard ? (
              <div className="space-y-3 rounded-xl border border-slate-300 bg-slate-50 p-4">
                <p className="text-xs font-bold text-slate-800">Add Manual Hazard</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Short hazard description"
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:outline-none"
                  />
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as HazardCategory)}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:outline-none"
                  >
                    {HAZARD_PROMPTS.map((item) => (
                      <option key={item.category} value={item.category}>
                        {item.category}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder="Why is this a risk right now? (optional)"
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:outline-none"
                />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAddHazard(false)}
                    className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleAddManualHazard}
                    className="min-h-10 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Save Hazard
                  </button>
                </div>
              </div>
            ) : null}

            <div className="space-y-3">
              {assessment.hazards
                .filter((hazard) => hazardFilter === 'all' || hazard.reviewStatus === hazardFilter)
                .map((hazard) => (
                <HazardCard
                  key={hazard.id}
                  hazard={hazard}
                  selected={selectedHazard?.id === hazard.id}
                  onSelect={() => setSelectedHazardId(hazard.id)}
                  onReviewChange={handleReviewChange}
                />
              ))}
            </div>
          </section>

          {/* Controls & Toolbox Talk Tabs */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('controls')}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-xs font-bold transition-colors sm:text-sm ${
                  activeTab === 'controls'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Hierarchy of Controls</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('toolbox')}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-xs font-bold transition-colors sm:text-sm ${
                  activeTab === 'toolbox'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Toolbox Talk</span>
              </button>
            </div>

            <div className="p-4 sm:p-5">
              {activeTab === 'controls' ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    ISO 45001:2018 Cl. 8.1.2 — apply controls from top to bottom. Source:{' '}
                    <span className="font-semibold text-slate-700">
                      {assessment.controlsSource === 'gemini'
                        ? 'Gemini AI (L.I. 2182 grounded)'
                        : 'GMC Hazard Library'}
                    </span>
                  </p>

                  {CONTROL_LEVELS.map(({ key, label, borderClass, pillClass }) => {
                    const items = assessment.controls[key]
                    if (items.length === 0) return null
                    return (
                      <div
                        key={key}
                        className={`rounded-r-lg border border-l-4 border-slate-200 bg-white p-3.5 ${borderClass}`}
                      >
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${pillClass}`}
                        >
                          {label}
                        </span>
                        <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 sm:text-sm">
                          {items.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl bg-gmc-dark p-4 text-white">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7ab3e8]">
                      2-Minute Crew Briefing
                    </p>
                    <h3 className="mt-1 text-base font-bold">{assessment.toolboxTalk.headline}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                      {assessment.toolboxTalk.summary}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Key Safety Points
                    </h4>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                      {assessment.toolboxTalk.keyPoints.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Questions for the Crew
                    </h4>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                      {assessment.toolboxTalk.checkQuestions.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-red-200 bg-red-50 p-3.5">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-red-700">
                      Stop Work Immediately If:
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-red-900 sm:text-sm">
                      {assessment.toolboxTalk.stopWorkTriggers.map((trigger) => (
                        <li key={trigger}>{trigger}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Interactive Risk Matrix & Supervisor Sign-Off */}
        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <h2 className="text-sm font-bold text-slate-900">Interactive 5×5 Risk Matrix</h2>
            {selectedHazard ? (
              <p className="mt-1 text-xs leading-snug text-slate-600">
                Editing:{' '}
                <span className="font-semibold text-slate-900">{selectedHazard.title}</span> — tap
                any cell to update score.
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Select a hazard card to adjust its score.</p>
            )}

            <div className="mt-4">
              <RiskMatrix
                selectedLikelihood={selectedHazard?.likelihood}
                selectedSeverity={selectedHazard?.severity}
                onSelect={selectedHazard ? handleMatrixSelect : undefined}
              />
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <h2 className="text-sm font-bold text-slate-900">Supervisor Sign-Off</h2>
            {assessment.approvedAt && assessment.supervisorName ? (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  Approved by {assessment.supervisorName}
                </div>
                <p className="mt-1 text-xs text-emerald-800">
                  {new Date(assessment.approvedAt).toLocaleString()}
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <span className="font-bold text-slate-900">{pendingCount}</span> hazard
                  {pendingCount === 1 ? '' : 's'} require human review before approval.
                  {assessment.stopWorkTriggered
                    ? ' Stop-Work controls must remain active until supervision confirms closure.'
                    : ''}
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Supervisor Name *</span>
                  <input
                    type="text"
                    value={supervisorName}
                    onChange={(e) => setSupervisorName(e.target.value)}
                    placeholder="e.g. Kofi Asante"
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleApprove}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Approve Assessment
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleExportPdf}
              className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Export Signed PDF
            </button>
          </section>
        </aside>
      </div>
    </div>
  )
}
