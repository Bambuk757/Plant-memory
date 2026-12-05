import { useCallback, useEffect, useState } from 'react'
import { translate } from '../i18n'

/** Runs an async loader once and exposes loading / error / data / reload. */
export function useAsync<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const run = useCallback(() => {
    setLoading(true)
    setError(null)
    loader()
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : translate('common.wentWrong')))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(run, [run])
  return { data, error, loading, reload: run }
}
