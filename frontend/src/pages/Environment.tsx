import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, EmptyState, ErrorState, Loading } from '../components/ui'
import { SensorCards } from '../components/SensorCards'
import { useAsync } from '../hooks/useAsync'
import { useSensors } from '../hooks/useSensors'
import { formatDateTime } from '../lib/format'
import { api } from '../services/api'

interface Point {
  ts: number
  temperature: number | null
  air_humidity: number | null
  soil_moisture: number | null
}

const hhmm = (ts: number) => new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

function MetricChart({ title, unit, dataKey, color, data }: {
  title: string
  unit: string
  dataKey: keyof Omit<Point, 'ts'>
  color: string
  data: Point[]
}) {
  return (
    <Card title={`${title}, ${unit}`}>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#d5dfcc" />
            <XAxis dataKey="ts" type="number" scale="time" domain={['dataMin', 'dataMax']}
              tickFormatter={hhmm} tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} domain={['auto', 'auto']} />
            <Tooltip labelFormatter={(ts) => formatDateTime(new Date(Number(ts)).toISOString())}
              formatter={(v) => `${v} ${unit}`} />
            <Line type="monotone" dataKey={dataKey} name={title} stroke={color} strokeWidth={2}
              dot={false} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

export default function Environment() {
  const { data: plants, error, loading, reload } = useAsync(api.listPlants)
  const [plantId, setPlantId] = useState('')
  const selected = plantId || (plants && plants[0] ? String(plants[0].id) : '')
  const { readings, latest, error: sensorError } = useSensors(selected)

  if (loading) return <Loading />
  if (error || !plants) return <ErrorState message={error ?? 'Нет данных'} onRetry={reload} />

  const data: Point[] = (readings ?? []).map((r) => ({
    ts: new Date(r.created_at).getTime(),
    temperature: r.temperature ?? null,
    air_humidity: r.air_humidity ?? null,
    soil_moisture: r.soil_moisture ?? null,
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Мониторинг среды</h1>
          <p className="text-bark">Температура, влажность воздуха и почвы. Данные обновляются каждые 10 секунд.</p>
        </div>
        {plants.length > 0 && (
          <label className="block">
            <span className="text-sm text-bark">Растение (датчик)</span>
            <select value={selected} onChange={(e) => setPlantId(e.target.value)}
              className="block rounded-lg border border-mist-line bg-white px-3 py-2">
              {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
      </div>

      {plants.length === 0 ? (
        <EmptyState title="Растений пока нет" hint="Датчик привязывается к растению. Сначала добавьте растение на странице ИИ-скана."
          action={<Link to="/scan" className="font-semibold text-canopy-700 underline">Перейти к скану</Link>} />
      ) : sensorError ? (
        <ErrorState message={sensorError} />
      ) : readings === null ? (
        <Loading />
      ) : (
        <>
          <Card title="Сейчас"><SensorCards latest={latest} /></Card>
          {data.length === 0 ? (
            <EmptyState title="Показаний пока нет"
              hint={`Включите ESP32: он должен отправлять данные для растения с id ${selected} (PLANT_ID в прошивке) на адрес вашего компьютера.`} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <MetricChart title="Температура воздуха" unit="°C" dataKey="temperature" color="#c9892b" data={data} />
              <MetricChart title="Влажность воздуха" unit="%" dataKey="air_humidity" color="#3f8a56" data={data} />
              <MetricChart title="Влажность почвы" unit="%" dataKey="soil_moisture" color="#1f4d34" data={data} />
            </div>
          )}
          <p className="text-xs text-bark">
            Датчики дают дополнительный контекст об условиях выращивания. Они не ставят диагноз растению.
          </p>
        </>
      )}
    </div>
  )
}
