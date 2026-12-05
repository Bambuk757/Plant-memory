// Подписи, даты и «сколько времени назад» зависят от языка и живут в src/i18n (хук useI18n).
// Здесь остались только функции, которым язык не нужен.

export function newest<T>(items: T[] | null | undefined, getDate: (item: T) => string): T | null {
  if (!items?.length) return null
  return [...items].sort((a, b) => +new Date(getDate(b)) - +new Date(getDate(a)))[0]
}

export type Tone = 'good' | 'warn' | 'bad' | 'neutral'

/** Backend values: healthy | attention | critical | unclear. Anything else stays neutral. */
export function statusTone(status?: string | null): Tone {
  const s = (status ?? '').toLowerCase()
  if (['healthy', 'good', 'ok'].includes(s)) return 'good'
  if (['warning', 'attention', 'stressed', 'needs_attention'].includes(s)) return 'warn'
  if (['critical', 'bad', 'diseased', 'unhealthy'].includes(s)) return 'bad'
  return 'neutral'
}

export const toneClasses: Record<Tone, { dot: string; bar: string; pill: string }> = {
  good: { dot: 'bg-fern', bar: 'bg-fern', pill: 'bg-fern/15 text-canopy-800 dark:text-fern-light' },
  warn: { dot: 'bg-amberleaf', bar: 'bg-amberleaf', pill: 'bg-amberleaf/15 text-amber-900 dark:text-amber-300' },
  bad: { dot: 'bg-blight', bar: 'bg-blight', pill: 'bg-blight/15 text-blight' },
  neutral: { dot: 'bg-bark/50', bar: 'bg-bark/40', pill: 'bg-bark/10 text-bark' },
}

export function changeTone(level?: string | null): Tone {
  const l = (level ?? '').toLowerCase()
  if (l === 'none') return 'good'
  if (l === 'minor') return 'warn'
  if (l === 'notable') return 'bad'
  return 'neutral'
}
