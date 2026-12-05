import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { History, ScanLine, Trash2 } from 'lucide-react'
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui'
import { ObservationResult } from '../components/ObservationResult'
import { SensorCards } from '../components/SensorCards'
import { useAsync } from '../hooks/useAsync'
import { useSensors } from '../hooks/useSensors'
import { formatDateTime, newest } from '../lib/format'
import { api, assetUrl } from '../services/api'

const linkButton = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 font-semibold'

function ProfileBody({ id }: { id: string }) {
  const { data, error, loading, reload } = useAsync(() => Promise.all([api.getPlant(id), api.getObservations(id)]))
  const { latest: sensor } = useSensors(id)
  const navigate = useNavigate()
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
      setFailure(e instanceof Error ? e.message : 'Что-то пошло не так')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Loading label="Загружаем профиль…" />
  if (error || !data) return <ErrorState message={error ?? 'Нет данных'} onRetry={reload} />

  const [plant, observations] = data
  const latest = newest(observations, (o) => o.created_at)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-bark"><Link to="/plants" className="underline">Растения</Link> / ID {plant.id}</p>
          <h1 className="text-3xl font-bold">{plant.name}</h1>
          <p className="text-bark">
            {[plant.species, plant.location].filter(Boolean).join(' · ') || 'Без описания'}
            {' · '}добавлено {formatDateTime(plant.created_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/scan?plant=${plant.id}`} className={`${linkButton} bg-canopy-800 text-white hover:bg-canopy-700`}>
            <ScanLine className="h-5 w-5" aria-hidden /> Сканировать
          </Link>
          <Link to={`/timeline/${plant.id}`} className={`${linkButton} border border-mist-line bg-white hover:border-fern`}>
            <History className="h-5 w-5" aria-hidden /> Хроника и сравнение
          </Link>
          {plant.species && (
            <button disabled={busy} className={`${linkButton} border border-mist-line bg-white hover:border-blight disabled:opacity-50`}
              onClick={() => remove(`Удалить тип «${plant.species}»?`, () => api.deleteSpecies(plant.id), reload)}>
              <Trash2 className="h-5 w-5" aria-hidden /> Удалить тип
            </button>
          )}
          <button disabled={busy} className={`${linkButton} border border-blight bg-white text-blight disabled:opacity-50`}
            onClick={() => remove(`Удалить «${plant.name}» вместе со всеми фото и историей? Вернуть будет нельзя.`,
              () => api.deletePlant(plant.id), () => navigate('/plants'))}>
            <Trash2 className="h-5 w-5" aria-hidden /> Удалить растение
          </button>
        </div>
      </div>

      {failure && <p role="alert" className="text-sm font-semibold text-blight">{failure}</p>}

      <Card title="Условия выращивания сейчас"><SensorCards latest={sensor} /></Card>

      {latest ? (
        <>
          <p className="-mb-3 text-sm font-semibold text-bark">Последний результат ИИ · {formatDateTime(latest.created_at)}</p>
          <ObservationResult obs={latest} />
        </>
      ) : (
        <EmptyState title="Наблюдений пока нет" hint="Сфотографируйте растение, и здесь появится первое наблюдение (исходное состояние)."
          action={<Link to={`/scan?plant=${plant.id}`} className="font-semibold text-fern underline">Сканировать</Link>} />
      )}

      {observations.length > 0 && (
        <Card title={`История фотографий (${observations.length})`}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {observations.map((o, i) => {
              const img = assetUrl(o.image_url)
              return (
                <li key={o.id} className="overflow-hidden rounded-lg border border-mist-line bg-white">
                  {img && <img src={img} alt={`Фото от ${formatDateTime(o.created_at)}`} className="h-32 w-full object-cover" />}
                  <div className="space-y-1 p-2">
                    <p className="text-xs text-bark">{formatDateTime(o.created_at)}{i === observations.length - 1 ? ' · исходное' : ''}</p>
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
