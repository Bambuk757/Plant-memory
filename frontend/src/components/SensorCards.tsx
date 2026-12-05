import { Droplets, Sprout, Thermometer } from 'lucide-react'
import { timeAgo } from '../lib/format'
import type { SensorReading } from '../types/api'

/** ESP32 шлёт данные каждые 30 секунд; если новых нет дольше 2 минут, считаем, что связи нет. */
const ONLINE_MS = 2 * 60 * 1000

export function sensorOnline(reading?: SensorReading | null): boolean {
  return !!reading && Date.now() - new Date(reading.created_at).getTime() < ONLINE_MS
}

const ITEMS = [
  { key: 'temperature', label: 'Температура воздуха', unit: '°C', icon: Thermometer },
  { key: 'air_humidity', label: 'Влажность воздуха', unit: '%', icon: Droplets },
  { key: 'soil_moisture', label: 'Влажность почвы', unit: '%', icon: Sprout },
] as const

export function SensorCards({ latest }: { latest?: SensorReading | null }) {
  const online = sensorOnline(latest)
  const dot = !latest ? 'bg-bark/40' : online ? 'bg-fern' : 'bg-amberleaf'
  const text = !latest
    ? 'Датчик ещё не присылал данные'
    : online
      ? `Датчик на связи · обновлено ${timeAgo(latest.created_at)}`
      : `Нет связи с датчиком · последние данные ${timeAgo(latest.created_at)}`

  return (
    <div>
      <p className="mb-3 flex items-center gap-2 text-sm text-bark">
        <span className={`h-2.5 w-2.5 rounded-full ${dot}`} /> {text}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {ITEMS.map(({ key, label, unit, icon: Icon }) => {
          const value = latest?.[key]
          return (
            <div key={key} className="rounded-lg border border-mist-line bg-white p-4">
              <p className="flex items-center gap-2 text-sm text-bark">
                <Icon className="h-4 w-4" aria-hidden /> {label}
              </p>
              <p className="mt-1 text-3xl font-bold">
                {value == null ? '—' : value.toFixed(1)}
                {value != null && <span className="ml-1 text-base font-semibold text-bark">{unit}</span>}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
