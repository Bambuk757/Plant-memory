import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { newest, timeAgo } from '../lib/format'
import { api, assetUrl } from '../services/api'
import type { Observation, Plant } from '../types/api'

interface Row {
  plant: Plant
  latest: Observation | null
}

async function load(): Promise<Row[]> {
  const plants = await api.listPlants()
  return Promise.all(
    plants.map(async (plant) => {
      try {
        return { plant, latest: newest(await api.getObservations(plant.id), (o) => o.created_at) }
      } catch {
        return { plant, latest: null }
      }
    }),
  )
}

const field = 'w-full rounded-lg border border-mist-line bg-white px-3 py-2'

export default function Plants() {
  const { data, error, loading, reload } = useAsync(load)
  const [name, setName] = useState('')
  const [species, setSpecies] = useState('')
  const [location, setLocation] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setFailure(null)
    try {
      await api.createPlant({
        name: name.trim(),
        species: species.trim() || undefined,
        location: location.trim() || undefined,
      })
      setName('')
      setSpecies('')
      setLocation('')
      reload()
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Что-то пошло не так')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Растения</h1>
        <p className="text-bark">Каждое растение имеет свой номер (ID) и свою историю наблюдений.</p>
      </div>

      <Card title="Добавить растение">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-4">
          <input className={field} value={name} maxLength={100} onChange={(e) => setName(e.target.value)}
            placeholder="Название, например: Томат" aria-label="Название растения" />
          <input className={field} value={species} maxLength={100} onChange={(e) => setSpecies(e.target.value)}
            placeholder="Культура (необязательно)" aria-label="Культура" />
          <input className={field} value={location} maxLength={100} onChange={(e) => setLocation(e.target.value)}
            placeholder="Место в теплице (необязательно)" aria-label="Расположение" />
          <button disabled={busy || !name.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-canopy-800 px-4 py-2 font-semibold text-white hover:bg-canopy-700 disabled:opacity-50">
            <Plus className="h-5 w-5" aria-hidden /> Добавить
          </button>
        </form>
        {failure && <p role="alert" className="mt-3 text-sm font-semibold text-blight">{failure}</p>}
      </Card>

      {loading ? (
        <Loading label="Загружаем растения…" />
      ) : error || !data ? (
        <ErrorState message={error ?? 'Нет данных'} onRetry={reload} />
      ) : data.length === 0 ? (
        <EmptyState title="Растений пока нет" hint="Добавьте первое растение выше, затем сфотографируйте его на странице ИИ-скана." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map(({ plant, latest }) => {
            const img = assetUrl(latest?.image_url)
            return (
              <li key={plant.id}>
                <Link to={`/plants/${plant.id}`}
                  className="block overflow-hidden rounded-xl border border-mist-line bg-mist-card hover:border-fern">
                  {img ? (
                    <img src={img} alt={`Последнее фото: ${plant.name}`} className="h-44 w-full object-cover" />
                  ) : (
                    <div className="flex h-44 items-center justify-center bg-mist text-sm text-bark">Фото пока нет</div>
                  )}
                  <div className="space-y-1 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-bold">{plant.name}</h2>
                      <span className="text-xs text-bark">ID {plant.id}</span>
                    </div>
                    <p className="text-sm text-bark">
                      {[plant.species, plant.location].filter(Boolean).join(' · ') || 'Без описания'}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <StatusBadge status={latest?.health_status} />
                      <span className="text-xs text-bark">
                        {latest ? `Наблюдение: ${timeAgo(latest.created_at)}` : 'Наблюдений нет'}
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
