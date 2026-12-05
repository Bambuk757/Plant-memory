import { Card, StatusBadge } from './ui'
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
  const img = assetUrl(obs.image_url)
  const pnProblem = obs.plantnet_status === 'error' || obs.plantnet_status === 'partial'
  return (
    <Card title="Результат" action={<StatusBadge status={obs.health_status} />}>
      <div className="space-y-4">
        {img && <img src={img} alt="Проанализированное фото" className="max-h-72 rounded-lg" />}
        <p>{obs.summary}</p>
        {obs.plant_type && <p className="text-sm"><strong>Растение (Gemini):</strong> {obs.plant_type}</p>}
        <List title="Определение вида (Pl@ntNet)" items={(obs.species_guesses ?? []).map((s) =>
          `${s.common_name ? `${s.common_name} (${s.scientific_name})` : s.scientific_name}: оценка ${percent(s.score)}`)} />
        <List title="Что видно" items={obs.visible_features} />
        <List title="Возможные причины" items={obs.possible_concerns} />
        <List title="Возможные болезни и вредители (Pl@ntNet)" items={(obs.disease_guesses ?? []).map((d) =>
          `${d.name}: оценка ${percent(d.score)}`)} />
        {obs.recommendation && <p className="text-sm"><strong>Совет:</strong> {obs.recommendation}</p>}
        {pnProblem && <p className="text-sm text-bark">Pl@ntNet ответил не полностью (проверьте ключ и дневной лимит).</p>}
        <p className="text-xs text-bark">
          Это предположения ИИ, а не диагноз. Перед обработкой препаратами посоветуйтесь с агрономом.
        </p>
      </div>
    </Card>
  )
}
