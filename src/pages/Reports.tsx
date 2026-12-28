import { FileDown, RotateCcw, Search, Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { RiskBadge, StatusBadge } from '../components/RiskBadge'
import { EmptyState, FeedbackNotice, LoadingState } from '../components/UiStates'
import { SITE_LOCATIONS } from '../data/hazardLibrary'
import type { RiskLevel, SiteLocation, TakeFiveAssessment } from '../types'
import { parseInspectionsCsv } from '../utils/csvParser'
import { exportAssessmentPdf } from '../utils/pdfExport'
import { loadAssessments, mergeAssessments, resetToSampleAssessments } from '../utils/storage'

export function Reports() {
  const csvInputRef = useRef<HTMLInputElement>(null)
  const [assessments, setAssessments] = useState<TakeFiveAssessment[]>(() => loadAssessments())
  const [query, setQuery] = useState('')
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('All')
  const [locationFilter, setLocationFilter] = useState<'All' | SiteLocation>('All')
  const [notice, setNotice] = useState<string | null>(null)
  const [csvLoading, setCsvLoading] = useState(false)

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
        new Set([...SITE_LOCATIONS.map((site) => site.id), ...assessments.map((item) => item.location)]),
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
      const result = await parseInspectionsCsv(file)
      if (result.assessments.length > 0) {
        const merged = mergeAssessments(result.assessments)
        setAssessments(merged)
        setNotice(`Imported ${result.assessments.length} assessment(s) from ${file.name}.`)
      } else {
        setNotice(result.errors[0] ?? 'No valid rows found in CSV.')
      }
    } finally {
      setCsvLoading(false)
    }
  }

  function handleExportRow(item: TakeFiveAssessment) {
    try {
      exportAssessmentPdf(item)
      setNotice(`Exported PDF for ${item.referenceCode}.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'PDF export will be wired in Phase 3.')
    }
  }

  function handleResetDemo() {
    const seeded = resetToSampleAssessments()
    setAssessments(seeded)
    setQuery('')
    setRiskFilter('All')
    setLocationFilter('All')
    setNotice('Restored GMC Nsuta sample assessments.')
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Assessment Reports &amp; Archive
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Showing {filtered.length} of {assessments.length} Take Five records saved locally.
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
            onClick={handleResetDemo}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            Reset Demo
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
        <FeedbackNotice
          kind={notice.toLowerCase().includes('imported') || notice.toLowerCase().includes('exported') ? 'success' : 'warning'}
          title="Report action"
        >
          {notice}
        </FeedbackNotice>
      ) : null}

      {csvLoading ? <LoadingState label="Importing inspection CSV..." /> : null}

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

      {/* Empty State */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No assessments match your filters"
          description="Try clearing the search or risk/location filter."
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

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link
                    to={`/assessments/${item.id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-lg bg-gmc-dark px-3 text-xs font-semibold text-white hover:bg-black"
                  >
                    Open
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleExportRow(item)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                    PDF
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
                      <button
                        type="button"
                        onClick={() => handleExportRow(item)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
