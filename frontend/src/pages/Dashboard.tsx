import { Link } from 'react-router-dom'
import { ScanLine } from 'lucide-react'
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { api, assetUrl } from '../services/api'
import { formatDateTime, newest, statusTone, timeAgo, toneClasses } from '../lib/format'
import type { Observation, Plant, SensorReading } from '../types/api'

/** Frontend rule (not from the backend): a reading older than this counts as "stale". */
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

const num = (v?: number | null, unit = '') => (v == null ? 'No data' : `${Math.round(v * 10) / 10}${unit}`)

export default function Dashboard() {
  const { data, error, loading, reload } = useAsync(loadDashboard)

  if (loading) return <Loading label="Loading your plants…" />
  if (error || !data) return <ErrorState message={error ?? 'No data'} onRetry={reload} />

  // Health overview: latest observation status per plant
  const healthCounts = new Map<string, number>()
  data.forEach(({ observations }) => {
    const label = newest(observations, (o) => o.created_at)?.health_status || 'Not analysed'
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
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-bark">How your plants are doing right now.</p>
        </div>
        <Link to="/scan" className="inline-flex items-center gap-2 rounded-lg bg-canopy-800 px-4 py-2 font-semibold text-white hover:bg-canopy-700">
          <ScanLine className="h-5 w-5" aria-hidden /> Scan a plant
        </Link>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <div>
            <p className="font-display text-6xl font-bold leading-none">{data.length}</p>
            <p className="mt-1 text-bark">{data.length === 1 ? 'plant registered' : 'plants registered'}</p>
          </div>
          <div className="min-w-[16rem] flex-1">
            {data.length === 0 ? (
              <EmptyState title="No plants yet" hint="Register your first plant to start tracking it."
                action={<Link to="/plants" className="font-semibold text-fern underline">Go to Plants</Link>} />
            ) : (
              <>
                <div className="flex h-4 overflow-hidden rounded-full bg-mist" role="img"
                  aria-label={[...healthCounts].map(([k, v]) => `${v} ${k}`).join(', ')}>
                  {[...healthCounts].map(([label, count]) => (
                    <div key={label} style={{ width: `${(count / data.length) * 100}%` }}
                      className={toneClasses[statusTone(label)].bar} />
                  ))}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {[...healthCounts].map(([label, count]) => (
                    <li key={label} className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${toneClasses[statusTone(label)].dot}`} />
                      {label}: <strong>{count}</strong>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Latest sensor readings"
          action={
            <span className="flex items-center gap-2 text-sm text-bark">
              <span className={`h-2 w-2 rounded-full ${anyOnline ? 'bg-fern' : 'bg-bark/50'}`} />
              {anyOnline ? 'Sensors connected' : 'No sensor reporting'}
            </span>
          }>
          {sensorRows.length === 0 ? (
            <EmptyState title="No plants to show sensors for" />
          ) : (
            <ul className="divide-y divide-mist-line">
              {sensorRows.map(({ plant, latest, state }) => (
                <li key={plant.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <Link to={`/plants/${plant.id}`} className="font-semibold hover:underline">{plant.name}</Link>
                    <span className="text-xs text-bark">
                      {state === 'error' && 'Could not load sensors'}
                      {state === 'none' && 'No readings received'}
                      {(state === 'online' || state === 'stale') && latest &&
                        `${state === 'stale' ? 'Stale · ' : ''}${timeAgo(latest.created_at)}`}
                    </span>
                  </div>
                  {latest && (
                    <dl className={`mt-1 grid grid-cols-3 gap-2 text-sm ${state === 'stale' ? 'opacity-60' : ''}`}>
                      <div><dt className="text-bark">Temperature</dt><dd className="font-semibold">{num(latest.temperature, '°C')}</dd></div>
                      <div><dt className="text-bark">Air humidity</dt><dd className="font-semibold">{num(latest.air_humidity, '%')}</dd></div>
                      <div><dt className="text-bark">Soil moisture</dt><dd className="font-semibold">{num(latest.soil_moisture, '%')}</dd></div>
                    </dl>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent observations">
          {recent.length === 0 ? (
            <EmptyState title="No observations yet" hint="Scan a plant to record its first observation."
              action={<Link to="/scan" className="font-semibold text-fern underline">Open AI scan</Link>} />
          ) : (
            <ul className="space-y-3">
              {recent.map(({ plant, obs }) => {
                const img = assetUrl(obs.image_url)
                return (
                  <li key={`${plant.id}-${obs.id}`} className="flex gap-3">
                    {img ? (
                      <img src={img} alt={`${plant.name} on ${formatDateTime(obs.created_at)}`}
                        className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="h-14 w-14 shrink-0 rounded-lg bg-mist" aria-hidden />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/plants/${plant.id}`} className="font-semibold hover:underline">{plant.name}</Link>
                        <StatusBadge status={obs.health_status} />
                      </div>
                      <p className="truncate text-sm text-bark">{obs.summary || 'No AI summary'}</p>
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
