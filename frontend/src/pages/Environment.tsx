import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, EmptyState, ErrorState, Loading } from '../components/ui'
import { SensorCards } from '../components/SensorCards'
import { useAsync } from '../hooks/useAsync'
import { useSensors } from '../hooks/useSensors'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n/LanguageContext'
import { api } from '../services/api'

interface Point {
  ts: number
  temperature: number | null
  air_humidity: number | null
  soil_moisture: number | null
}

function MetricChart({ title, unit, dataKey, color, data }: {
  title: string
  unit: string
  dataKey: keyof Omit<Point, 'ts'>
  color: string
  data: Point[]
}) {
  const { formatClock, formatDateTime } = useI18n()
  const { theme } = useTheme()
  const dark = theme === 'dark'
  const grid = dark ? '#2b3f33' : '#d5dfcc'
  const axis = dark ? '#9aafa0' : '#5b6b5f'
  return (
    <Card title={`${title}, ${unit}`}>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 12, bottom: 0, left: -12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={grid} />
            <XAxis dataKey="ts" type="number" scale="time" domain={['dataMin', 'dataMax']}
              tickFormatter={formatClock} tick={{ fontSize: 12, fill: axis }} stroke={grid} />
            <YAxis tick={{ fontSize: 12, fill: axis }} stroke={grid} domain={['auto', 'auto']} />
            <Tooltip
              contentStyle={{ background: dark ? '#16231c' : '#ffffff', border: `1px solid ${grid}`, borderRadius: 8 }}
              labelStyle={{ color: dark ? '#e6efe3' : '#17372a' }}
              itemStyle={{ color: dark ? '#e6efe3' : '#17372a' }}
              labelFormatter={(ts) => formatDateTime(new Date(Number(ts)).toISOString())}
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
  const { t } = useI18n()
  const { theme } = useTheme()
  const [plantId, setPlantId] = useState('')
  const selected = plantId || (plants && plants[0] ? String(plants[0].id) : '')
  const { readings, latest, error: sensorError } = useSensors(selected)

  if (loading) return <Loading />
  if (error || !plants) return <ErrorState message={error ?? t('common.noData')} onRetry={reload} />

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
          <h1 className="text-3xl font-bold">{t('env.title')}</h1>
          <p className="text-bark">{t('env.subtitle')}</p>
        </div>
        {plants.length > 0 && (
          <label className="block">
            <span className="text-sm text-bark">{t('env.plantSensor')}</span>
            <select value={selected} onChange={(e) => setPlantId(e.target.value)}
              className="block rounded-lg border border-mist-line bg-surface px-3 py-2">
              {plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
      </div>

      {plants.length === 0 ? (
        <EmptyState title={t('common.noPlantsYet')} hint={t('env.noPlantsHint')}
          action={<Link to="/scan" className="font-semibold text-link underline">{t('env.goScan')}</Link>} />
      ) : sensorError ? (
        <ErrorState message={sensorError} />
      ) : readings === null ? (
        <Loading />
      ) : (
        <>
          <Card title={t('env.now')}><SensorCards latest={latest} /></Card>
          {data.length === 0 ? (
            <EmptyState title={t('common.noReadingsYet')}
              hint={t('env.noReadingsHint', { id: selected })} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              <MetricChart title={t('sensor.airTemp')} unit="°C" dataKey="temperature" color="#c9892b" data={data} />
              <MetricChart title={t('common.airHumidity')} unit="%" dataKey="air_humidity" color={theme === 'dark' ? '#6fbf86' : '#3f8a56'} data={data} />
              <MetricChart title={t('common.soilMoisture')} unit="%" dataKey="soil_moisture" color={theme === 'dark' ? '#9bd3a8' : '#1f4d34'} data={data} />
            </div>
          )}
          <p className="text-xs text-bark">
            {t('env.note')}
          </p>
        </>
      )}
    </div>
  )
}
