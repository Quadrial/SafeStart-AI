import { Download, FileDown, LoaderCircle, Search, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { RiskBadge, StatusBadge } from '../components/RiskBadge'
import { EmptyState, FeedbackNotice, LoadingState } from '../components/UiStates'
import { SITE_LOCATIONS } from '../data/hazardLibrary'
import {
  deleteAssessmentFromDb,
  fetchAssessmentsFromDb,
  saveAssessmentsBatchToDb,
} from '../services/assessmentService'
import type { RiskLevel, SiteLocation, TakeFiveAssessment } from '../types'

export function Reports() {
  const csvInputRef = useRef<HTMLInputElement>(null)
  const [assessments, setAssessments] = useState<TakeFiveAssessment[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('All')
  const [locationFilter, setLocationFilter] = useState<'All' | SiteLocation>('All')
  const [notice, setNotice] = useState<{
    kind: 'success' | 'warning' | 'error'
    title: string
    message: string
  } | null>(null)
  const [csvLoading, setCsvLoading] = useState(false)
  const [exportingId, setExportingId] = useState<string | null>(null)
  const [itemToDelete, setItemToDelete] = useState<TakeFiveAssessment | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    void fetchAssessmentsFromDb()
      .then((rows) => {
        if (active) setAssessments(rows)
      })
      .catch((caught: unknown) => {
        if (active) {
          setNotice({
            kind: 'error',
            title: 'Could not load assessments',
            message: caught instanceof Error ? caught.message : 'Unable to reach database.',
          })
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return assessments.filter((item) => {
      const matchesQuery =
        !q ||
        item.referenceCode.toLowerCase().includes(q) ||
        item.task.toLowerCase().includes(q) ||
        item.equipment.toLowerCase().includes(q) ||
        item.crewLead.toLowerCase().includes(q)
      const matchesRisk = riskFilter === 'All' || item.highestConfirmedLevel === riskFilter
      const matchesLocation = locationFilter === 'All' || item.location === locationFilter
      return matchesQuery && matchesRisk && matchesLocation
    })
  }, [assessments, query, riskFilter, locationFilter])

  const reportLocations = useMemo(
    () =>
      Array.from(
        new Set([
          ...SITE_LOCATIONS.map((site) => site.id),
          ...assessments.map((item) => item.location),
        ]),
      ),
    [assessments],
  )

  async function handleCsvUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setCsvLoading(true)
    setNotice(null)
    try {
      const { parseInspectionsCsv } = await import('../utils/csvParser')
      const result = await parseInspectionsCsv(file, assessments)
      if (result.assessments.length > 0) {
        const saved = await saveAssessmentsBatchToDb(result.assessments)
        const refreshed = await fetchAssessmentsFromDb()
        setAssessments(refreshed)
        setNotice({
          kind: result.errors.length > 0 ? 'warning' : 'success',
          title: 'CSV imported to database',
          message:
            result.errors.length > 0
              ? `Saved ${saved.length} assessment(s) from ${file.name}. (${result.errors.length} row notice(s): ${result.errors[0]})`
              : `Saved ${saved.length} assessment(s) from ${file.name}.`,
        })
      } else {
        setNotice({
          kind: 'warning',
          title: 'CSV import skipped',
          message: result.errors[0] ?? 'No valid rows found in CSV.',
        })
      }
    } catch (err) {
      setNotice({
        kind: 'error',
        title: 'CSV import failed',
        message: err instanceof Error ? err.message : 'Unable to parse or save CSV rows.',
      })
    } finally {
      setCsvLoading(false)
    }
  }

  async function handleExportRow(item: TakeFiveAssessment) {
    setExportingId(item.id)
    try {
      const { exportAssessmentPdf } = await import('../utils/pdfExport')
      await exportAssessmentPdf(item)
      setNotice({
        kind: 'success',
        title: 'PDF exported',
        message: `Exported PDF for ${item.referenceCode}.`,
      })
    } catch (err) {
      setNotice({
        kind: 'warning',
        title: 'PDF export failed',
        message: err instanceof Error ? err.message : 'Unable to generate PDF.',
      })
    } finally {
      setExportingId(null)
    }
  }

  async function handleConfirmDelete() {
    if (!itemToDelete) return
    setDeleting(true)
    setNotice(null)
    try {
      await deleteAssessmentFromDb(itemToDelete.id)
      setAssessments((prev) => prev.filter((item) => item.id !== itemToDelete.id))
      setNotice({
        kind: 'success',
        title: 'Assessment deleted',
        message: `Removed ${itemToDelete.referenceCode} and its AI prompt logs.`,
      })
      setItemToDelete(null)
    } catch (err) {
      setNotice({
        kind: 'error',
        title: 'Delete failed',
        message: err instanceof Error ? err.message : 'Unable to delete assessment.',
      })
      setItemToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Assessment Reports &amp; Archive
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Showing {filtered.length} of {assessments.length} Take Five records saved in your database.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2 sm:flex">
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gmc-navy px-4 text-xs font-bold text-white hover:bg-gmc-navy-dark sm:text-sm"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => {
              void import('../utils/csvParser').then(({ downloadCsvTemplate }) =>
                downloadCsvTemplate(),
              )
            }}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            CSV Template
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleCsvUpload(e)}
            className="hidden"
          />
        </div>
      </div>

      {notice ? (
        <FeedbackNotice kind={notice.kind} title={notice.title}>
          {notice.message}
        </FeedbackNotice>
      ) : null}

      {csvLoading ? <LoadingState label="Importing inspection CSV into Supabase..." /> : null}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-4">
        <label className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ref, task, equipment, or crew lead..."
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm focus:border-gmc-navy focus:ring-2 focus:ring-gmc-navy/20 focus:outline-none"
          />
        </label>

        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value as 'All' | RiskLevel)}
          aria-label="Filter by risk level"
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:outline-none"
        >
          <option value="All">All Risk Levels</option>
          <option value="Critical">Critical (17–25)</option>
          <option value="High">High (10–16)</option>
          <option value="Medium">Medium (5–9)</option>
          <option value="Low">Low (1–4)</option>
        </select>

        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value as 'All' | SiteLocation)}
          aria-label="Filter by location"
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-gmc-navy focus:outline-none"
        >
          <option value="All">All Locations</option>
          {reportLocations.map((site) => (
            <option key={site} value={site}>
              {SITE_LOCATIONS.find((knownSite) => knownSite.id === site)?.label ?? site}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading reports from Supabase..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={assessments.length === 0 ? 'No saved reports yet' : 'No assessments match your filters'}
          description={
            assessments.length === 0
              ? 'Complete a Take Five assessment or import a CSV to populate your archive.'
              : 'Try clearing the search or risk/location filter.'
          }
        />
      ) : (
        <>
          {/* Mobile & Tablet Card List */}
          <ul className="space-y-3 lg:hidden">
            {filtered.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {item.referenceCode}
                  </span>
                  <StatusBadge status={item.status} />
                  {item.highestConfirmedLevel ? (
                    <RiskBadge
                      level={item.highestConfirmedLevel}
                      score={item.highestConfirmedScore}
                    />
                  ) : null}
                </div>

                <Link
                  to={`/assessments/${item.id}`}
                  className="mt-2 block text-sm font-bold text-gmc-dark hover:text-gmc-navy"
                >
                  {item.task}
                </Link>
                <p className="mt-1 text-xs text-slate-500">
                  {item.location} · {item.equipment} · {item.crewLead}
                </p>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <Link
                    to={`/assessments/${item.id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-lg bg-gmc-dark px-3 text-xs font-semibold text-white hover:bg-black"
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    disabled={exportingId === item.id}
                    onClick={() => void handleExportRow(item)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    {exportingId === item.id ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {exportingId === item.id ? 'Wait' : 'PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setItemToDelete(item)}
                    aria-label={`Delete ${item.referenceCode}`}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs lg:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Task &amp; Equipment</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Crew Lead</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-600">
                      <Link to={`/assessments/${item.id}`} className="hover:underline">
                        {item.referenceCode}
                      </Link>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <Link
                        to={`/assessments/${item.id}`}
                        className="block truncate font-semibold text-gmc-dark hover:text-gmc-navy"
                      >
                        {item.task}
                      </Link>
                      <span className="block truncate text-xs text-slate-500">
                        {item.equipment}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{item.location}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{item.crewLead}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {item.highestConfirmedLevel ? (
                        <RiskBadge
                          level={item.highestConfirmedLevel}
                          score={item.highestConfirmedScore}
                        />
                      ) : (
                        <span className="text-xs text-slate-400">Pending</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={exportingId === item.id}
                          onClick={() => void handleExportRow(item)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                        >
                          {exportingId === item.id ? (
                            <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {exportingId === item.id ? 'Exporting' : 'PDF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemToDelete(item)}
                          aria-label={`Delete ${item.referenceCode}`}
                          title={`Delete ${item.referenceCode}`}
                          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ConfirmDialog
        open={itemToDelete !== null}
        title={`Delete ${itemToDelete?.referenceCode ?? 'assessment'}?`}
        description="This permanently removes the assessment and all linked AI prompt/reply logs from your database."
        confirmLabel="Delete Assessment"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleting) setItemToDelete(null)
        }}
      />
    </div>
  )
}
