import { type FormEvent, useEffect, useState } from 'react'
import { ScanLine } from 'lucide-react'
import { Card, ErrorState, Loading, StatusBadge } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { api, assetUrl } from '../services/api'
import type { Observation, Plant } from '../types/api'

const percent = (v: number) => `${Math.round(v * 100)}%`
const field = 'w-full rounded-lg border border-mist-line bg-white px-3 py-2'
const button = 'inline-flex items-center gap-2 rounded-lg bg-canopy-800 px-4 py-2 font-semibold text-white hover:bg-canopy-700 disabled:opacity-50'

export default function Scan() {
  const { data, error, loading, reload } = useAsync(api.listPlants)
  const [added, setAdded] = useState<Plant[]>([])
  const [plantId, setPlantId] = useState('')
  const [name, setName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [result, setResult] = useState<Observation | null>(null)

  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  if (loading) return <Loading />
  if (error || !data) return <ErrorState message={error ?? 'Нет данных'} onRetry={reload} />

  const plants = [...data, ...added]
  const selected = plantId || (plants[0] ? String(plants[0].id) : '')

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setFailure(null)
    try {
      await action()
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Что-то пошло не так')
    } finally {
      setBusy(false)
    }
  }

  function addPlant(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    run(async () => {
      const plant = await api.createPlant({ name: name.trim() })
      setAdded((list) => [...list, plant])
      setPlantId(String(plant.id))
      setName('')
      setResult(null)
    })
  }

  function analyze(e: FormEvent) {
    e.preventDefault()
    if (!file || !selected) return
    setResult(null)
    run(async () => setResult(await api.analyze(file, selected)))
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Сканирование с помощью ИИ</h1>
        <p className="text-bark">Сфотографируйте лист крупным планом при хорошем освещении.</p>
      </div>

      <Card title="Фото растения">
        <form onSubmit={addPlant} className="mb-4 flex gap-2">
          <input className={field} value={name} maxLength={100} onChange={(e) => setName(e.target.value)}
            placeholder="Новое растение, например: Томат" aria-label="Название нового растения" />
          <button className={button} disabled={busy || !name.trim()}>Добавить</button>
        </form>
        <form onSubmit={analyze} className="space-y-4">
          <label className="block">
            <span className="text-sm text-bark">Растение</span>
            <select className={field} value={selected} disabled={busy}
              onChange={(e) => { setPlantId(e.target.value); setResult(null) }}>
              {plants.length === 0 && <option value="">Сначала добавьте растение</option>}
              {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} aria-label="Фотография"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null) }} />
          {preview && <img src={preview} alt="Выбранное фото" className="max-h-72 rounded-lg" />}
          <button className={button} disabled={busy || !file || !selected}>
            <ScanLine className="h-5 w-5" aria-hidden /> Анализировать
          </button>
        </form>
        {busy && <Loading label="Подождите…" />}
        {failure && <p role="alert" className="mt-3 text-sm font-semibold text-blight">{failure}</p>}
      </Card>

      {result && <Result obs={result} />}
    </div>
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

function Result({ obs }: { obs: Observation }) {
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
