export function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Дата неизвестна'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Дата неизвестна'
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return 'никогда'
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (Number.isNaN(mins)) return 'неизвестно'
  if (mins < 1) return 'только что'
  if (mins < 60) return `${mins} мин назад`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} ч назад`
  return `${Math.round(hours / 24)} д назад`
}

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
  good: { dot: 'bg-fern', bar: 'bg-fern', pill: 'bg-fern/15 text-canopy-800' },
  warn: { dot: 'bg-amberleaf', bar: 'bg-amberleaf', pill: 'bg-amberleaf/15 text-amber-900' },
  bad: { dot: 'bg-blight', bar: 'bg-blight', pill: 'bg-blight/15 text-blight' },
  neutral: { dot: 'bg-bark/50', bar: 'bg-bark/40', pill: 'bg-bark/10 text-bark' },
}

/** Русские подписи для статусов здоровья, которые возвращает бэкенд. */
const STATUS_LABELS: Record<string, string> = {
  healthy: 'Здорово',
  attention: 'Требует внимания',
  critical: 'Критично',
  unclear: 'Неясно',
}

export function statusLabel(status?: string | null): string {
  if (!status) return 'Не проанализировано'
  return STATUS_LABELS[status.toLowerCase()] ?? status
}

/** Склонение: pluralRu(5, ['растение', 'растения', 'растений']) -> 'растений' */
export function pluralRu(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return forms[2]
  if (b > 1 && b < 5) return forms[1]
  if (b === 1) return forms[0]
  return forms[2]
}

/** Итог сравнения двух фото (none | minor | notable | unclear). Это индикатор мониторинга, а не диагноз. */
const CHANGE_LABELS: Record<string, string> = {
  none: 'Без заметных изменений',
  minor: 'Наблюдать',
  notable: 'Нужен осмотр',
  unclear: 'Неясно',
}

export function changeLabel(level?: string | null): string {
  return CHANGE_LABELS[(level ?? '').toLowerCase()] ?? 'Не сравнивали'
}

export function changeTone(level?: string | null): Tone {
  const l = (level ?? '').toLowerCase()
  if (l === 'none') return 'good'
  if (l === 'minor') return 'warn'
  if (l === 'notable') return 'bad'
  return 'neutral'
}
