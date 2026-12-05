import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { History, ScanLine, Trash2 } from 'lucide-react'
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui'
import { ObservationResult } from '../components/ObservationResult'
import { SensorCards } from '../components/SensorCards'
import { useAsync } from '../hooks/useAsync'
import { useSensors } from '../hooks/useSensors'
import { useI18n } from '../i18n/LanguageContext'
import { newest } from '../lib/format'
import { api, assetUrl } from '../services/api'

const linkButton = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold'

function ProfileBody({ id }: { id: string }) {
  const { data, error, loading, reload } = useAsync(() => Promise.all([api.getPlant(id), api.getObservations(id)]))
  const { latest: sensor } = useSensors(id)
  const navigate = useNavigate()
  const { t, formatDateTime } = useI18n()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function remove(question: string, action: () => Promise<unknown>, done: () => void) {
    if (!window.confirm(question)) return
    setBusy(true)
    setFailure(null)
    try {
      await action()
      done()
    } catch (e) {
      setFailure(e instanceof Error ? e.message : t('common.wentWrong'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Loading label={t('profile.loading')} />
  if (error || !data) return <ErrorState message={error ?? t('common.noData')} onRetry={reload} />

  const [plant, observations] = data
  const latest = newest(observations, (o) => o.created_at)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-bark"><Link to="/plants" className="underline">{t('nav.plants')}</Link> / ID {plant.id}</p>
          <h1 className="text-3xl font-bold">{plant.name}</h1>
          <p className="text-bark">
            {[plant.species, plant.location].filter(Boolean).join(' · ') || t('common.noDescription')}
            {' · '}{t('profile.addedOn', { date: formatDateTime(plant.created_at) })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/scan?plant=${plant.id}`} className={`${linkButton} bg-brand text-white hover:bg-brand-hover`}>
            <ScanLine className="h-5 w-5" aria-hidden /> {t('profile.scan')}
          </Link>
          <Link to={`/timeline/${plant.id}`} className={`${linkButton} border border-mist-line bg-surface hover:border-fern`}>
            <History className="h-5 w-5" aria-hidden /> {t('profile.timeline')}
          </Link>
          {plant.species && (
            <button disabled={busy} className={`${linkButton} border border-mist-line bg-surface hover:border-blight disabled:opacity-50`}
              onClick={() => remove(t('profile.confirmDeleteSpecies', { species: plant.species ?? '' }), () => api.deleteSpecies(plant.id), reload)}>
              <Trash2 className="h-5 w-5" aria-hidden /> {t('profile.deleteSpecies')}
            </button>
          )}
          <button disabled={busy} className={`${linkButton} border border-blight bg-surface text-blight disabled:opacity-50`}
            onClick={() => remove(t('profile.confirmDeletePlant', { name: plant.name }),
              () => api.deletePlant(plant.id), () => navigate('/plants'))}>
            <Trash2 className="h-5 w-5" aria-hidden /> {t('profile.deletePlant')}
          </button>
        </div>
      </div>

      {failure && <p role="alert" className="text-sm font-semibold text-blight">{failure}</p>}

      <Card title={t('profile.conditions')}><SensorCards latest={sensor} /></Card>

      {latest ? (
        <>
          <p className="-mb-3 text-sm font-semibold text-bark">{t('profile.lastAi', { date: formatDateTime(latest.created_at) })}</p>
          <ObservationResult obs={latest} />
        </>
      ) : (
        <EmptyState title={t('common.noObsYet')} hint={t('profile.emptyHint')}
          action={<Link to={`/scan?plant=${plant.id}`} className="font-semibold text-fern underline">{t('profile.scan')}</Link>} />
      )}

      {observations.length > 0 && (
        <Card title={t('profile.history', { n: observations.length })}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {observations.map((o, i) => {
              const img = assetUrl(o.image_url)
              return (
                <li key={o.id} className="overflow-hidden rounded-lg border border-mist-line bg-surface">
                  {img && <img src={img} alt={t('profile.photoFrom', { date: formatDateTime(o.created_at) })} className="h-32 w-full object-cover" />}
                  <div className="space-y-1 p-2">
                    <p className="text-xs text-bark">{formatDateTime(o.created_at)}{i === observations.length - 1 ? ` · ${t('common.original')}` : ''}</p>
                    <StatusBadge status={o.health_status} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}

export default function PlantProfile() {
  const { id = '' } = useParams()
  return <ProfileBody key={id} id={id} />
}
