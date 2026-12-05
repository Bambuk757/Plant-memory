import { Card, StatusBadge } from './ui'
import { useI18n } from '../i18n/LanguageContext'
import { assetUrl } from '../services/api'
import type { Observation } from '../types/api'

const percent = (v: number) => `${Math.round(v * 100)}%`

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <ul className="list-disc pl-5 text-sm">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  )
}

export function ObservationResult({ obs }: { obs: Observation }) {
  const { t } = useI18n()
  const img = assetUrl(obs.image_url)
  const pnProblem = obs.plantnet_status === 'error' || obs.plantnet_status === 'partial'
  return (
    <Card title={t('obs.result')} action={<StatusBadge status={obs.health_status} />}>
      <div className="space-y-4">
        {img && <img src={img} alt={t('obs.analyzedAlt')} className="max-h-72 rounded-lg" />}
        <p>{obs.summary}</p>
        {obs.plant_type && <p className="text-sm"><strong>{t('obs.plantGemini')}</strong> {obs.plant_type}</p>}
        <List title={t('obs.speciesTitle')} items={(obs.species_guesses ?? []).map((s) =>
          `${s.common_name ? `${s.common_name} (${s.scientific_name})` : s.scientific_name}: ${t('obs.score', { p: percent(s.score) })}`)} />
        <List title={t('obs.visible')} items={obs.visible_features} />
        <List title={t('obs.concerns')} items={obs.possible_concerns} />
        <List title={t('obs.diseases')} items={(obs.disease_guesses ?? []).map((d) =>
          `${d.name}: ${t('obs.score', { p: percent(d.score) })}`)} />
        {obs.recommendation && <p className="text-sm"><strong>{t('obs.advice')}</strong> {obs.recommendation}</p>}
        {pnProblem && <p className="text-sm text-bark">{t('obs.plantnetPartial')}</p>}
        <p className="text-xs text-bark">
          {t('obs.disclaimer')}
        </p>
      </div>
    </Card>
  )
}
