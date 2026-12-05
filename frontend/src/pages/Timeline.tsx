import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Loader2, Sparkles } from 'lucide-react'
import { ChangeBadge } from '../components/ChangeBadge'
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { translate } from '../i18n'
import { useI18n } from '../i18n/LanguageContext'
import { api, assetUrl, type CompareTarget } from '../services/api'
import type { ComparisonResult, Observation } from '../types/api'

const msg = (e: unknown) => (e instanceof Error ? e.message : translate('common.wentWrong'))
const num = (v?: number | null, unit = '') => (v == null ? '—' : `${Math.round(v * 10) / 10}${unit}`)

function Photo({ obs, label }: { obs: Observation; label: string }) {
  const { formatDateTime } = useI18n()
  const img = assetUrl(obs.image_url)
  return (
    <figure className="overflow-hidden rounded-lg border border-mist-line bg-surface">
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
  const { t, formatDateTime } = useI18n()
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
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${against === value ? 'bg-brand text-white' : 'border border-mist-line bg-surface'}`}>
      {label}
    </button>
  )

  return (
    <div className="space-y-6">
      {!latest || !previous ? (
        <EmptyState title={latest ? t('tl.needOne') : t('common.noObsYet')}
          hint={t('tl.needHint')}
          action={<Link to={`/scan?plant=${plantId}`} className="font-semibold text-fern underline">{t('tl.takePhoto')}</Link>} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('tl.compareWith')}>
            {tab('previous', t('tl.withPrevious'))}
            {tab('first', t('tl.withFirst'))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Photo obs={previous} label={against === 'first' ? t('tl.original') : t('tl.earlier')} />
            <Photo obs={latest} label={t('tl.now')} />
          </div>

          <p className="text-sm text-bark">
            {cmp.days_between != null ? t('tl.days', { n: Math.round(cmp.days_between * 10) / 10 }) : t('tl.daysUnknown')}
            {' '}
            {sensors && sensors.count > 0
              ? t('tl.sensorsAvg', { t: num(sensors.avg_temperature, '°C'), a: num(sensors.avg_air_humidity, '%'), s: num(sensors.avg_soil_moisture, '%'), c: sensors.count })
              : t('tl.noSensors')}
          </p>

          <Card title={t('tl.whatChanged')} action={ai ? <ChangeBadge level={ai.change_level} /> : undefined}>
            <div className="space-y-4">
              {ai ? (
                <>
                  {!ai.comparable && (
                    <p className="rounded-lg border border-amberleaf/40 bg-amberleaf/10 p-3 text-sm">
                      {t('tl.lowConfidence')}{' '}
                      {ai.retake_advice ?? t('tl.retakeDefault')}
                    </p>
                  )}
                  {ai.summary && <p>{ai.summary}</p>}
                  <List title={t('tl.noticeable')} items={ai.changes} />
                  <List title={t('tl.possibleNotDiagnosis')} items={ai.possible_concerns} />
                  {ai.recommendation && <p className="text-sm"><strong>{t('obs.advice')}</strong> {ai.recommendation}</p>}
                  {ai.confidence != null && (
                    <p className="text-xs text-bark">{t('tl.aiConfidence', { p: Math.round(ai.confidence * 100) })}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-bark">
                  {t('tl.aiNotYet')}
                </p>
              )}
              <button onClick={runAi} disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
                {busy ? t('tl.comparing') : ai ? t('tl.compareAgain') : t('tl.compareAi')}
              </button>
              {failure && <p role="alert" className="text-sm font-semibold text-blight">{failure}</p>}
              <p className="text-xs text-bark">
                {t('tl.indicatorNote')}
              </p>
            </div>
          </Card>
        </>
      )}

      {observations.length > 0 && (
        <Card title={t('tl.allObs')}>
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
                      {i === observations.length - 1 && <span className="text-xs text-bark">{t('tl.originalObs')}</span>}
                    </div>
                    <p className="truncate text-sm text-bark">{o.summary || t('common.noAiDescription')}</p>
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
  const { t } = useI18n()
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: plants, error, loading, reload } = useAsync(api.listPlants)

  if (loading) return <Loading />
  if (error || !plants) return <ErrorState message={error ?? t('common.noData')} onRetry={reload} />

  const selected = id ?? (plants[0] ? String(plants[0].id) : '')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{t('tl.title')}</h1>
          <p className="text-bark">{t('tl.subtitle')}</p>
        </div>
        {plants.length > 0 && (
          <label className="block">
            <span className="text-sm text-bark">{t('common.plant')}</span>
            <select value={selected} onChange={(e) => navigate(`/timeline/${e.target.value}`)}
              className="block rounded-lg border border-mist-line bg-surface px-3 py-2">
              {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {plants.length === 0 ? (
        <EmptyState title={t('common.noPlantsYet')} action={<Link to="/plants" className="font-semibold text-fern underline">{t('tl.addPlant')}</Link>} />
      ) : (
        <TimelineBody key={selected} plantId={selected} />
      )}
    </div>
  )
}
