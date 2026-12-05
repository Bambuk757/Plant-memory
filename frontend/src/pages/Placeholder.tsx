import { EmptyState } from '../components/ui'
import { useI18n } from '../i18n/LanguageContext'

/** Temporary page used for routes that are not built yet. */
export default function Placeholder({ title }: { title: string }) {
  const { t } = useI18n()
  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold">{title}</h1>
      <EmptyState title={t('placeholder.title')} hint={t('placeholder.hint')} />
    </div>
  )
}
