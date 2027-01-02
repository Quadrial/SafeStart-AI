import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Clock,
  FileCheck2,
  MapPin,
  PlusCircle,
  Sun,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { RiskBadge, StatusBadge } from '../components/RiskBadge'
import { EmptyState, FeedbackNotice, LoadingState } from '../components/UiStates'
import { useTheme } from '../contexts/theme'
import { RISK_BANDS } from '../data/riskMatrixRules'
import { fetchAssessmentsFromDb } from '../services/assessmentService'
import type { RiskLevel, TakeFiveAssessment } from '../types'
import { formatDuration } from '../utils/storage'

export function Dashboard() {
  const { isDark } = useTheme()
  const [assessments, setAssessments] = useState<TakeFiveAssessment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void fetchAssessmentsFromDb()
      .then((rows) => {
        if (active) setAssessments(rows)
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'Unable to load assessments.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const stats = useMemo(() => {
    const openHighCritical = assessments.filter(
      (a) =>
        a.status !== 'Approved' &&
        (a.highestConfirmedLevel === 'High' || a.highestConfirmedLevel === 'Critical'),
    ).length
    const pendingApproval = assessments.filter((a) => a.status !== 'Approved').length
    const validDurations = assessments
      .map((a) => a.completionDurationSeconds)
      .filter((seconds) => Number.isFinite(seconds) && seconds > 0 && seconds <= 3600)
    const avgDuration =
      validDurations.length > 0
        ? Math.round(validDurations.reduce((sum, s) => sum + s, 0) / validDurations.length)
        : 0

    return {
      total: assessments.length,
      openHighCritical,
      pendingApproval,
      avgDuration,
    }
  }, [assessments])

  const categoryChartData = useMemo(() => {
    const counts = new Map<string, number>()
    for (const assessment of assessments) {
      for (const hazard of assessment.hazards) {
        if (hazard.reviewStatus === 'rejected') continue
        counts.set(hazard.category, (counts.get(hazard.category) ?? 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .map(([category, count]) => ({
        category: category
          .replace('Working at Height', 'Height')
          .replace('Electrical Work', 'Electrical'),
        fullCategory: category,
        count,
      }))
      .sort((a, b) => b.count - a.count)
  }, [assessments])

  const riskBreakdown = useMemo(() => {
    const counts: Record<RiskLevel, number> = { Low: 0, Medium: 0, High: 0, Critical: 0 }
    for (const assessment of assessments) {
      for (const hazard of assessment.hazards) {
        if (hazard.reviewStatus === 'rejected') continue
        counts[hazard.riskLevel] += 1
      }
    }
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0)
    return RISK_BANDS.map((band) => ({
      ...band,
      count: counts[band.level],
      pct: total > 0 ? Math.round((counts[band.level] / total) * 100) : 0,
    }))
  }, [assessments])

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header & Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
            GMC Nsuta Safety Overview
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Digital Take Five &amp; Task Risk Assessments · Ghana Manganese Company Limited
          </p>
        </div>

        <Link
          to="/take-five/new"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gmc-navy px-5 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-gmc-navy-dark active:scale-[0.99] sm:w-auto"
        >
          <PlusCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Start New Take Five</span>
        </Link>
      </div>

      {error ? (
        <FeedbackNotice kind="error" title="Could not load dashboard data">
          {error}
        </FeedbackNotice>
      ) : null}

      {loading ? (
        <LoadingState label="Loading your assessments from Supabase..." />
      ) : (
        <>
          <section className="ui-enter grid gap-3 rounded-2xl border border-gmc-navy-border bg-gmc-dark p-4 text-white shadow-sm sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#9bc2e3]">
                <Sun className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9bc2e3]">
                  Operations Status
                </p>
                <p className="mt-1 text-sm font-bold sm:text-base">
                  {stats.total === 0
                    ? 'Ready for your first Take Five assessment'
                    : stats.openHighCritical > 0
                      ? `${stats.openHighCritical} open high/critical safety action${stats.openHighCritical === 1 ? '' : 's'}`
                      : 'No open high or critical safety actions'}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/70">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {assessments[0]?.location ?? 'GMC Nsuta'}
                  </span>
                  <span>{assessments[0]?.shift ?? 'Live workspace'}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end">
              <div className="w-full rounded-xl bg-white/8 px-4 py-2 text-center sm:w-auto sm:min-w-24">
                <p className="text-lg font-bold text-amber-300">{stats.pendingApproval}</p>
                <p className="text-[10px] uppercase tracking-wide text-white/65">Pending</p>
              </div>
            </div>
          </section>

          {/* KPI Grid */}
          <section className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">Total Assessments</p>
                <ClipboardCheck className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{stats.total}</p>
              <p className="mt-1 text-[11px] text-slate-500">Synced to Supabase</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">Open High / Critical</p>
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-red-600 sm:text-3xl">
                {stats.openHighCritical}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Requires stop-work review</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">Pending Approval</p>
                <FileCheck2 className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-700 sm:text-3xl">
                {stats.pendingApproval}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Awaiting supervisor sign-off</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">Avg. Completion Time</p>
                <Clock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
                {stats.avgDuration > 0 ? formatDuration(stats.avgDuration) : '—'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Fast toolbox cadence</p>
            </div>
          </section>

          {assessments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center sm:p-12">
              <EmptyState
                title="No assessments recorded yet"
                description="Start a new Take Five to capture site context, hazard prompts, optional photo scan, AI controls, and supervisor sign-off directly in your database."
              />
              <Link
                to="/take-five/new"
                className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gmc-navy px-5 py-3 text-sm font-bold text-white hover:bg-gmc-navy-dark"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Start New Take Five
              </Link>
            </div>
          ) : (
            <>
              {/* Charts & Breakdown */}
              <section className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-6">
                <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5 xl:col-span-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                      Hazard Distribution by Category
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Active (non-rejected) hazards across your saved assessments
                    </p>
                  </div>

                  <div className="mt-4 h-64 w-full min-w-0 sm:h-72">
                    {categoryChartData.length === 0 ? (
                      <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-500">
                        No active hazards recorded yet.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={categoryChartData}
                          margin={{ top: 8, right: 8, left: -18, bottom: 20 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke={isDark ? '#2a3644' : '#e2e8f0'}
                          />
                          <XAxis
                            dataKey="category"
                            tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                            tickLine={false}
                            axisLine={{ stroke: isDark ? '#334252' : '#cbd5e1' }}
                            interval={0}
                            angle={-25}
                            textAnchor="end"
                            height={52}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc' }}
                            contentStyle={{
                              borderRadius: '10px',
                              borderColor: isDark ? '#334252' : '#e2e8f0',
                              backgroundColor: isDark ? '#182028' : '#ffffff',
                              color: isDark ? '#f1f5f9' : '#0f172a',
                              fontSize: '12px',
                            }}
                            formatter={(value) => [`${String(value)} hazard(s)`, 'Count']}
                          />
                          <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={44}>
                            {categoryChartData.map((entry, idx) => (
                              <Cell
                                key={entry.fullCategory}
                                fill={
                                  idx === 0
                                    ? isDark
                                      ? '#3b82f6'
                                      : '#00386d'
                                    : isDark
                                      ? '#64748b'
                                      : '#222222'
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
                  <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                    Risk Level Breakdown
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    5×5 matrix totals across active hazards
                  </p>

                  <div className="mt-5 space-y-4">
                    {riskBreakdown.map((band) => (
                      <div key={band.level} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: band.chartColor }}
                            />
                            {band.level} ({band.min}–{band.max})
                          </span>
                          <span className="font-semibold text-slate-600">
                            {band.count}{' '}
                            <span className="font-normal text-slate-400">({band.pct}%)</span>
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${band.pct}%`, backgroundColor: band.chartColor }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    Any <span className="font-semibold text-slate-900">confirmed</span> hazard
                    scoring <span className="font-semibold text-red-700">10–25 (High/Critical)</span>{' '}
                    triggers an automatic Stop-Work Alert.
                  </div>
                </div>
              </section>

              {/* Saved Assessments List */}
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
                  <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                    Recent Take Five Assessments
                  </h2>
                  <Link
                    to="/reports"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-gmc-navy hover:text-gmc-navy-dark"
                  >
                    View all
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <ul className="divide-y divide-slate-200">
                  {assessments.slice(0, 6).map((item) => (
                    <li key={item.id}>
                      <Link
                        to={`/assessments/${item.id}`}
                        className="flex flex-col gap-2.5 px-4 py-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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
                          <p className="mt-1.5 text-sm font-semibold text-slate-900 sm:truncate">
                            {item.task}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {item.location} · {item.equipment} · {item.crewLead}
                          </p>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-600">
                          Review
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
