import { Link } from 'react-router-dom'
import { ScanLine } from 'lucide-react'
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useI18n } from '../i18n/LanguageContext'
import { api, assetUrl } from '../services/api'
import { newest, statusTone, toneClasses } from '../lib/format'
import type { Observation, Plant, SensorReading } from '../types/api'

/** Правило фронтенда (не бэкенда): показание старше этого срока считается устаревшим. */
const STALE_MINUTES = 30

interface PlantData {
  plant: Plant
  observations: Observation[] | null // null = request failed
  readings: SensorReading[] | null // null = request failed
}

// No "all observations" endpoint exists, so we load per plant. Ask backend for an aggregate later.
async function loadDashboard(): Promise<PlantData[]> {
  const plants = await api.listPlants()
  return Promise.all(
    plants.map(async (plant) => {
      const [o, s] = await Promise.allSettled([api.getObservations(plant.id), api.getSensors(plant.id)])
      return {
        plant,
        observations: o.status === 'fulfilled' ? o.value : null,
        readings: s.status === 'fulfilled' ? s.value : null,
      }
    }),
  )
}

export default function Dashboard() {
  const { data, error, loading, reload } = useAsync(loadDashboard)
  const { t, formatDateTime, timeAgo, statusLabel, plantWord } = useI18n()
  const num = (v?: number | null, unit = '') => (v == null ? t('common.noData') : `${Math.round(v * 10) / 10}${unit}`)

  if (loading) return <Loading label={t('dash.loading')} />
  if (error || !data) return <ErrorState message={error ?? t('common.noData')} onRetry={reload} />

  // Health overview: latest observation status per plant
  const healthCounts = new Map<string, number>()
  data.forEach(({ observations }) => {
    const label = newest(observations, (o) => o.created_at)?.health_status || ''
    healthCounts.set(label, (healthCounts.get(label) ?? 0) + 1)
  })

  const recent = data
    .flatMap(({ plant, observations }) => (observations ?? []).map((obs) => ({ plant, obs })))
    .sort((a, b) => +new Date(b.obs.created_at) - +new Date(a.obs.created_at))
    .slice(0, 6)

  const sensorRows = data.map(({ plant, readings }) => {
    const latest = newest(readings, (r) => r.created_at)
    const fresh = latest && Date.now() - new Date(latest.created_at).getTime() < STALE_MINUTES * 60000
    const state = readings === null ? 'error' : !latest ? 'none' : fresh ? 'online' : 'stale'
    return { plant, latest, state }
  })
  const anyOnline = sensorRows.some((r) => r.state === 'online')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t('dash.title')}</h1>
          <p className="text-bark">{t('dash.subtitle')}</p>
        </div>
        <Link to="/scan" className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover">
          <ScanLine className="h-5 w-5" aria-hidden /> {t('dash.scanBtn')}
        </Link>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <div>
            <p className="font-display text-6xl font-bold leading-none">{data.length}</p>
            <p className="mt-1 text-bark">{t('dash.added', { word: plantWord(data.length) })}</p>
          </div>
          <div className="min-w-[16rem] flex-1">
            {data.length === 0 ? (
              <EmptyState title={t('common.noPlantsYet')} hint={t('dash.emptyHint')}
                action={<Link to="/plants" className="font-semibold text-fern underline">{t('dash.goPlants')}</Link>} />
            ) : (
              <>
                <div className="flex h-4 overflow-hidden rounded-full bg-mist" role="img"
                  aria-label={[...healthCounts].map(([k, v]) => `${statusLabel(k)}: ${v}`).join(', ')}>
                  {[...healthCounts].map(([label, count]) => (
                    <div key={label} style={{ width: `${(count / data.length) * 100}%` }}
                      className={toneClasses[statusTone(label)].bar} />
                  ))}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {[...healthCounts].map(([label, count]) => (
                    <li key={label} className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${toneClasses[statusTone(label)].dot}`} />
                      {statusLabel(label)}: <strong>{count}</strong>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={t('dash.sensorsTitle')}
          action={
            <span className="flex items-center gap-2 text-sm text-bark">
              <span className={`h-2 w-2 rounded-full ${anyOnline ? 'bg-fern' : 'bg-bark/50'}`} />
              {anyOnline ? t('dash.sensorsOnline') : t('dash.sensorsOffline')}
            </span>
          }>
          {sensorRows.length === 0 ? (
            <EmptyState title={t('dash.noPlantsForSensors')} />
          ) : (
            <ul className="divide-y divide-mist-line">
              {sensorRows.map(({ plant, latest, state }) => (
                <li key={plant.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <Link to={`/plants/${plant.id}`} className="font-semibold hover:underline">{plant.name}</Link>
                    <span className="text-xs text-bark">
                      {state === 'error' && t('dash.sensorsFailed')}
                      {state === 'none' && t('common.noReadingsYet')}
                      {(state === 'online' || state === 'stale') && latest &&
                        `${state === 'stale' ? t('dash.stale') : ''}${timeAgo(latest.created_at)}`}
                    </span>
                  </div>
                  {latest && (
                    <dl className={`mt-1 grid grid-cols-3 gap-2 text-sm ${state === 'stale' ? 'opacity-60' : ''}`}>
                      <div><dt className="text-bark">{t('common.temperature')}</dt><dd className="font-semibold">{num(latest.temperature, '°C')}</dd></div>
                      <div><dt className="text-bark">{t('common.airHumidity')}</dt><dd className="font-semibold">{num(latest.air_humidity, '%')}</dd></div>
                      <div><dt className="text-bark">{t('common.soilMoisture')}</dt><dd className="font-semibold">{num(latest.soil_moisture, '%')}</dd></div>
                    </dl>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t('dash.recentTitle')}>
          {recent.length === 0 ? (
            <EmptyState title={t('common.noObsYet')} hint={t('dash.recentHint')}
              action={<Link to="/scan" className="font-semibold text-fern underline">{t('dash.openScan')}</Link>} />
          ) : (
            <ul className="space-y-3">
              {recent.map(({ plant, obs }) => {
                const img = assetUrl(obs.image_url)
                return (
                  <li key={`${plant.id}-${obs.id}`} className="flex gap-3">
                    {img ? (
                      <img src={img} alt={`${plant.name}, ${formatDateTime(obs.created_at)}`}
                        className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="h-14 w-14 shrink-0 rounded-lg bg-mist" aria-hidden />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/plants/${plant.id}`} className="font-semibold hover:underline">{plant.name}</Link>
                        <StatusBadge status={obs.health_status} />
                      </div>
                      <p className="truncate text-sm text-bark">{obs.summary || t('common.noAiDescription')}</p>
                      <p className="text-xs text-bark">{formatDateTime(obs.created_at)}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
