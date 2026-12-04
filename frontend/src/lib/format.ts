export function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Unknown date'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Unknown date'
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return 'never'
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (Number.isNaN(mins)) return 'unknown'
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.round(hours / 24)} d ago`
}

export function newest<T>(items: T[] | null | undefined, getDate: (item: T) => string): T | null {
  if (!items?.length) return null
  return [...items].sort((a, b) => +new Date(getDate(b)) - +new Date(getDate(a)))[0]
}

export type Tone = 'good' | 'warn' | 'bad' | 'neutral'

/** TEMPORARY: the real list of health_status values is unconfirmed. Unknown values stay neutral. */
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
