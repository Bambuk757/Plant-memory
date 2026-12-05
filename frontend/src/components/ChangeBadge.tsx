import { useI18n } from '../i18n/LanguageContext'
import { changeTone, toneClasses } from '../lib/format'

export function ChangeBadge({ level }: { level?: string | null }) {
  const { changeLabel } = useI18n()
  const tone = changeTone(level)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneClasses[tone].pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${toneClasses[tone].dot}`} />
      {changeLabel(level)}
    </span>
  )
}
