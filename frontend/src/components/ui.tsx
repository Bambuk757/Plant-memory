import type { ReactNode } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useI18n } from '../i18n/LanguageContext'
import { statusTone, toneClasses } from '../lib/format'

export function Card({ title, action, children, className = '' }: {
  title?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-xl border border-mist-line bg-mist-card p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n()
  return (
    <div role="status" className="flex items-center gap-2 py-8 text-bark">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> {label ?? t('common.loading')}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n()
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-blight/30 bg-blight/5 p-4">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-blight" aria-hidden />
      <div>
        <p className="font-semibold text-blight">{t('common.loadFailed')}</p>
        <p className="text-sm text-bark">{message}</p>
        {onRetry && (
          <button onClick={onRetry} className="mt-2 text-sm font-semibold text-link underline">
            {t('common.retry')}
          </button>
        )}
      </div>
    </div>
  )
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-mist-line px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-bark">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function StatusBadge({ status }: { status?: string | null }) {
  const { statusLabel } = useI18n()
  const tone = statusTone(status)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneClasses[tone].pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${toneClasses[tone].dot}`} />
      {statusLabel(status)}
    </span>
  )
}
