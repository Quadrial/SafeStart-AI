import { ShieldAlert } from 'lucide-react'

interface AdvisoryBannerProps {
  compact?: boolean
}

export function AdvisoryBanner({ compact = false }: AdvisoryBannerProps) {
  return (
    <div
      role="note"
      className={`border-b border-amber-200 bg-amber-50 text-amber-950 ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-xs sm:px-6'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-start gap-2 sm:items-center">
        <ShieldAlert
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 sm:mt-0"
          aria-hidden="true"
        />
        <p className="leading-snug">
          <span className="font-semibold">Advisory Notice:</span> SafeStart AI supports—and never
          replaces—physical site inspection, crew judgement, or supervisor approval. All AI-detected
          hazards require human confirmation.
        </p>
      </div>
    </div>
  )
}
