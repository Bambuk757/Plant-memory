import { useEffect, useState } from 'react'
import { translate } from '../i18n'
import { api } from '../services/api'
import type { SensorReading } from '../types/api'

/** Загружает показания датчиков растения и обновляет их каждые `everyMs` миллисекунд (от старых к новым). */
export function useSensors(plantId: string, everyMs = 10000) {
  const [readings, setReadings] = useState<SensorReading[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setReadings(null)
    setError(null)
    if (!plantId) return
    let alive = true
    const load = () =>
      api
        .getSensors(plantId)
        .then((r) => {
          if (!alive) return
          setReadings(r)
          setError(null)
        })
        .catch((e: unknown) => {
          if (alive) setError(e instanceof Error ? e.message : translate('common.wentWrong'))
        })
    load()
    const timer = setInterval(load, everyMs)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [plantId, everyMs])

  const latest = readings && readings.length > 0 ? readings[readings.length - 1] : null
  return { readings, latest, error }
}
