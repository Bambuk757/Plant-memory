import { type FormEvent, useEffect, useState } from 'react'
import { Camera, Image as ImageIcon, ScanLine } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Card, ErrorState, Loading } from '../components/ui'
import { ObservationResult } from '../components/ObservationResult'
import { SensorCards } from '../components/SensorCards'
import { useAsync } from '../hooks/useAsync'
import { useSensors } from '../hooks/useSensors'
import { compressImage } from '../lib/image'
import { api } from '../services/api'
import type { Observation, Plant } from '../types/api'

const field = 'w-full rounded-lg border border-mist-line bg-white px-3 py-2'
const button = 'inline-flex items-center gap-2 rounded-lg bg-canopy-800 px-4 py-2 font-semibold text-white hover:bg-canopy-700 disabled:opacity-50'

export default function Scan() {
  const { data, error, loading, reload } = useAsync(api.listPlants)
  const [added, setAdded] = useState<Plant[]>([])
  const [params] = useSearchParams()
  const [plantId, setPlantId] = useState(params.get('plant') ?? '') // /scan?plant=3 выбирает растение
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

  const plants = [...(data ?? []), ...added]
  const selected = plantId || (plants[0] ? String(plants[0].id) : '')
  const { latest } = useSensors(selected)

  if (loading) return <Loading />
  if (error || !data) return <ErrorState message={error ?? 'Нет данных'} onRetry={reload} />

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
    run(async () => setResult(await api.analyze(await compressImage(file), selected)))
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Сканирование с помощью ИИ</h1>
        <p className="text-bark">Сфотографируйте лист крупным планом при хорошем освещении.</p>
      </div>

      <Card title="Условия в теплице сейчас"><SensorCards latest={latest} /></Card>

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
          {/* На телефоне capture="environment" открывает заднюю камеру, на компьютере откроется выбор файла */}
          <label className={`${button} w-full cursor-pointer justify-center py-4 text-lg ${busy ? 'pointer-events-none opacity-50' : ''}`}>
            <Camera className="h-6 w-6" aria-hidden /> {file ? 'Переснять' : 'Сфотографировать растение'}
            <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy}
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); e.target.value = '' }} />
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-2 text-sm font-semibold text-canopy-700 underline">
            <ImageIcon className="h-4 w-4" aria-hidden /> Выбрать из галереи
            <input type="file" accept="image/*" className="sr-only" disabled={busy}
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); e.target.value = '' }} />
          </label>
          {preview && <img src={preview} alt="Выбранное фото" className="max-h-72 rounded-lg" />}
          <button className={button} disabled={busy || !file || !selected}>
            <ScanLine className="h-5 w-5" aria-hidden /> Анализировать
          </button>
        </form>
        {busy && <Loading label="Анализируем фото, это может занять до 30 секунд…" />}
        {failure && <p role="alert" className="mt-3 text-sm font-semibold text-blight">{failure}</p>}
      </Card>

      {result && <ObservationResult obs={result} />}
    </div>
  )
}
