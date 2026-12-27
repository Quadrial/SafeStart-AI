import { AlertTriangle, CheckCircle2, LoaderCircle, SearchX } from 'lucide-react'
import type { ReactNode } from 'react'

interface FeedbackNoticeProps {
  kind: 'success' | 'warning' | 'error'
  title: string
  children?: ReactNode
  className?: string
}

export function FeedbackNotice({
  kind,
  title,
  children,
  className = '',
}: FeedbackNoticeProps) {
  const styles = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    warning: 'border-amber-300 bg-amber-50 text-amber-950',
    error: 'border-red-200 bg-red-50 text-red-900',
  }
  const Icon = kind === 'success' ? CheckCircle2 : AlertTriangle

  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${styles[kind]} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-bold">{title}</p>
        {children ? <div className="mt-1 text-xs leading-relaxed opacity-90">{children}</div> : null}
      </div>
    </div>
  )
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex min-h-32 items-center justify-center rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <LoaderCircle className="h-5 w-5 animate-spin text-gmc-navy" aria-hidden="true" />
        {label}
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <SearchX className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
      <p className="mt-2 text-sm font-bold text-slate-900">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  )
}
