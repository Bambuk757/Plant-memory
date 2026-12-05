import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Loader2, Sparkles } from 'lucide-react'
import { ChangeBadge } from '../components/ChangeBadge'
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { formatDateTime } from '../lib/format'
import { api, assetUrl, type CompareTarget } from '../services/api'
import type { ComparisonResult, Observation } from '../types/api'

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Что-то пошло не так')
const num = (v?: number | null, unit = '') => (v == null ? '—' : `${Math.round(v * 10) / 10}${unit}`)

function Photo({ obs, label }: { obs: Observation; label: string }) {
  const img = assetUrl(obs.image_url)
  return (
    <figure className="overflow-hidden rounded-lg border border-mist-line bg-white">
      {img && <img src={img} alt={`${label}: ${formatDateTime(obs.created_at)}`} className="h-64 w-full object-cover sm:h-80" />}
      <figcaption className="flex items-center justify-between gap-2 p-3 text-sm">
        <span><strong>{label}</strong> · {formatDateTime(obs.created_at)}</span>
        <StatusBadge status={obs.health_status} />
      </figcaption>
    </figure>
  )
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <ul className="list-disc pl-5 text-sm">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  )
}

function TimelineBody({ plantId }: { plantId: string }) {
  const [against, setAgainst] = useState<CompareTarget>('previous')
  const [cmp, setCmp] = useState<ComparisonResult | null>(null)
  const [observations, setObservations] = useState<Observation[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    setCmp(null)
    setError(null)
    setFailure(null)
    api.compare(plantId, against).then((r) => alive && setCmp(r)).catch((e) => alive && setError(msg(e)))
    return () => { alive = false }
  }, [plantId, against])

  useEffect(() => {
    let alive = true
    api.getObservations(plantId).then((o) => alive && setObservations(o)).catch(() => alive && setObservations([]))
    return () => { alive = false }
  }, [plantId])

  async function runAi() {
    setBusy(true)
    setFailure(null)
    try {
      setCmp(await api.compareAi(plantId, against))
    } catch (e) {
      setFailure(msg(e))
    } finally {
      setBusy(false)
    }
  }

  if (error) return <ErrorState message={error} />
  if (!cmp || observations === null) return <Loading />

  const { latest, previous, ai, sensors_between: sensors } = cmp
  const tab = (value: CompareTarget, label: string) => (
    <button key={value} onClick={() => setAgainst(value)} aria-pressed={against === value}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${against === value ? 'bg-canopy-800 text-white' : 'border border-mist-line bg-white'}`}>
      {label}
    </button>
  )

  return (
    <div className="space-y-6">
      {!latest || !previous ? (
        <EmptyState title={latest ? 'Нужно ещё одно фото' : 'Наблюдений пока нет'}
          hint="Для сравнения нужно минимум два фото одного растения. Снимайте с одного места, под одним углом и при похожем свете."
          action={<Link to={`/scan?plant=${plantId}`} className="font-semibold text-fern underline">Сделать фото</Link>} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="С чем сравнивать">
            {tab('previous', 'С предыдущим фото')}
            {tab('first', 'С исходным (первым) фото')}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Photo obs={previous} label={against === 'first' ? 'Исходное' : 'Раньше'} />
            <Photo obs={latest} label="Сейчас" />
          </div>

          <p className="text-sm text-bark">
            Между фото прошло {cmp.days_between != null ? `${Math.round(cmp.days_between * 10) / 10} дн.` : 'неизвестно сколько'}.
            {' '}
            {sensors && sensors.count > 0
              ? `Средние показания датчика за это время: ${num(sensors.avg_temperature, '°C')}, влажность воздуха ${num(sensors.avg_air_humidity, '%')}, влажность почвы ${num(sensors.avg_soil_moisture, '%')} (${sensors.count} измерений).`
              : 'Показаний датчика за этот период нет.'}
          </p>

          <Card title="Что изменилось (ИИ)" action={ai ? <ChangeBadge level={ai.change_level} /> : undefined}>
            <div className="space-y-4">
              {ai ? (
                <>
                  {!ai.comparable && (
                    <p className="rounded-lg border border-amberleaf/40 bg-amberleaf/10 p-3 text-sm">
                      Недостаточно уверенности: фото не удалось надёжно сопоставить.{' '}
                      {ai.retake_advice ?? 'Сделайте новое стандартизированное фото: то же место, угол, расстояние и освещение.'}
                    </p>
                  )}
                  {ai.summary && <p>{ai.summary}</p>}
                  <List title="Заметные изменения" items={ai.changes} />
                  <List title="Возможные причины (это не диагноз)" items={ai.possible_concerns} />
                  {ai.recommendation && <p className="text-sm"><strong>Совет:</strong> {ai.recommendation}</p>}
                  {ai.confidence != null && (
                    <p className="text-xs text-bark">Уверенность ИИ: {Math.round(ai.confidence * 100)}%</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-bark">
                  ИИ ещё не сравнивал эти два фото. Нажмите кнопку, чтобы узнать, что заметно изменилось.
                </p>
              )}
              <button onClick={runAi} disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg bg-canopy-800 px-4 py-2 font-semibold text-white hover:bg-canopy-700 disabled:opacity-50">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
                {busy ? 'Сравниваем (до 30 секунд)…' : ai ? 'Сравнить заново' : 'Сравнить с помощью ИИ'}
              </button>
              {failure && <p role="alert" className="text-sm font-semibold text-blight">{failure}</p>}
              <p className="text-xs text-bark">
                Это индикатор для наблюдения, а не диагноз. Датчики дают только контекст: система не утверждает, что они вызвали изменения.
              </p>
            </div>
          </Card>
        </>
      )}

      {observations.length > 0 && (
        <Card title="Все наблюдения">
          <ul className="space-y-3">
            {observations.map((o, i) => {
              const img = assetUrl(o.image_url)
              return (
                <li key={o.id} className="flex gap-3">
                  {img ? <img src={img} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                    : <div className="h-16 w-16 shrink-0 rounded-lg bg-mist" aria-hidden />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{formatDateTime(o.created_at)}</span>
                      <StatusBadge status={o.health_status} />
                      {i === observations.length - 1 && <span className="text-xs text-bark">исходное наблюдение</span>}
                    </div>
                    <p className="truncate text-sm text-bark">{o.summary || 'Нет описания от ИИ'}</p>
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

export default function Timeline() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: plants, error, loading, reload } = useAsync(api.listPlants)

  if (loading) return <Loading />
  if (error || !plants) return <ErrorState message={error ?? 'Нет данных'} onRetry={reload} />

  const selected = id ?? (plants[0] ? String(plants[0].id) : '')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Хроника растения</h1>
          <p className="text-bark">Память растения: как оно менялось от фото к фото.</p>
        </div>
        {plants.length > 0 && (
          <label className="block">
            <span className="text-sm text-bark">Растение</span>
            <select value={selected} onChange={(e) => navigate(`/timeline/${e.target.value}`)}
              className="block rounded-lg border border-mist-line bg-white px-3 py-2">
              {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {plants.length === 0 ? (
        <EmptyState title="Растений пока нет" action={<Link to="/plants" className="font-semibold text-fern underline">Добавить растение</Link>} />
      ) : (
        <TimelineBody key={selected} plantId={selected} />
      )}
    </div>
  )
}
