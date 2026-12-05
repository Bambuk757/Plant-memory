import { type FormEvent, useEffect, useState } from 'react'
import { Camera, Image as ImageIcon, ScanLine } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Card, ErrorState, Loading } from '../components/ui'
import { ObservationResult } from '../components/ObservationResult'
import { SensorCards } from '../components/SensorCards'
import { useAsync } from '../hooks/useAsync'
import { useSensors } from '../hooks/useSensors'
import { useI18n } from '../i18n/LanguageContext'
import { compressImage } from '../lib/image'
import { api } from '../services/api'
import type { Observation, Plant } from '../types/api'

const field = 'w-full rounded-lg border border-mist-line bg-surface px-3 py-2'
const button = 'inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50'

export default function Scan() {
  const { data, error, loading, reload } = useAsync(api.listPlants)
  const { t } = useI18n()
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
  if (error || !data) return <ErrorState message={error ?? t('common.noData')} onRetry={reload} />

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setFailure(null)
    try {
      await action()
    } catch (e) {
      setFailure(e instanceof Error ? e.message : t('common.wentWrong'))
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
        <h1 className="text-3xl font-bold">{t('scan.title')}</h1>
        <p className="text-bark">{t('scan.subtitle')}</p>
      </div>

      <Card title={t('scan.conditions')}><SensorCards latest={latest} /></Card>

      <Card title={t('scan.photoTitle')}>
        <form onSubmit={addPlant} className="mb-4 flex gap-2">
          <input className={field} value={name} maxLength={100} onChange={(e) => setName(e.target.value)}
            placeholder={t('scan.newPh')} aria-label={t('scan.newAria')} />
          <button className={button} disabled={busy || !name.trim()}>{t('common.add')}</button>
        </form>
        <form onSubmit={analyze} className="space-y-4">
          <label className="block">
            <span className="text-sm text-bark">{t('common.plant')}</span>
            <select className={field} value={selected} disabled={busy}
              onChange={(e) => { setPlantId(e.target.value); setResult(null) }}>
              {plants.length === 0 && <option value="">{t('scan.addFirst')}</option>}
              {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {/* На телефоне capture="environment" открывает заднюю камеру, на компьютере откроется выбор файла */}
          <label className={`${button} w-full cursor-pointer justify-center py-4 text-lg ${busy ? 'pointer-events-none opacity-50' : ''}`}>
            <Camera className="h-6 w-6" aria-hidden /> {file ? t('scan.retake') : t('scan.takePhoto')}
            <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy}
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); e.target.value = '' }} />
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-2 text-sm font-semibold text-link underline">
            <ImageIcon className="h-4 w-4" aria-hidden /> {t('scan.gallery')}
            <input type="file" accept="image/*" className="sr-only" disabled={busy}
              onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); e.target.value = '' }} />
          </label>
          {preview && <img src={preview} alt={t('scan.selectedAlt')} className="max-h-72 rounded-lg" />}
          <button className={button} disabled={busy || !file || !selected}>
            <ScanLine className="h-5 w-5" aria-hidden /> {t('scan.analyze')}
          </button>
        </form>
        {busy && <Loading label={t('scan.analyzing')} />}
        {failure && <p role="alert" className="mt-3 text-sm font-semibold text-blight">{failure}</p>}
      </Card>

      {result && <ObservationResult obs={result} />}
    </div>
  )
}
