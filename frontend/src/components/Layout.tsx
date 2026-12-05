import { NavLink, Outlet } from 'react-router-dom'
import { Activity, History, LayoutDashboard, Leaf, ScanLine, Sprout } from 'lucide-react'
import { useApiStatus } from '../hooks/useApiStatus'
import { useI18n } from '../i18n/LanguageContext'
import type { TKey } from '../i18n'
import { Switchers } from './Switchers'

const nav: { to: string; label: TKey; icon: typeof Leaf; end?: boolean }[] = [
  { to: '/', label: 'nav.home', icon: LayoutDashboard, end: true },
  { to: '/plants', label: 'nav.plants', icon: Sprout },
  { to: '/scan', label: 'nav.scan', icon: ScanLine },
  { to: '/timeline', label: 'nav.timeline', icon: History },
  { to: '/environment', label: 'nav.environment', icon: Activity },
]

function ConnectionPill({ compact = false }: { compact?: boolean }) {
  const status = useApiStatus()
  const { t } = useI18n()
  const map = {
    checking: ['bg-bark/50', t('conn.checking')],
    online: ['bg-fern-light', t('conn.online')],
    offline: ['bg-blight', t('conn.offline')],
  } as const
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-white/80">
      <span className={`h-2 w-2 rounded-full ${map[status][0]}`} />
      <span className={compact ? 'sr-only' : ''}>{map[status][1]}</span>
    </div>
  )
}

export default function Layout() {
  const { t } = useI18n()
  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-60 shrink-0 flex-col bg-canopy-900 p-5 text-white md:flex">
        <div className="mb-8 flex items-center gap-2 font-display text-xl font-bold">
          <Leaf className="h-6 w-6 text-fern-light" aria-hidden /> Tamyr Tech
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label={t('nav.aria')}>
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-canopy-700 text-white' : 'text-white/70 hover:bg-canopy-800'}`}>
              <Icon className="h-5 w-5" aria-hidden /> {t(label)}
            </NavLink>
          ))}
        </nav>
        <div className="mb-4"><Switchers /></div>
        <ConnectionPill />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-2 bg-canopy-900 px-4 py-3 text-white md:hidden">
          <span className="flex items-center gap-2 font-display font-bold">
            <Leaf className="h-5 w-5 text-fern-light" aria-hidden /> Tamyr Tech
          </span>
          <div className="flex items-center gap-3">
            <Switchers />
            <ConnectionPill compact />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8">
          <Outlet />
        </main>
        <nav aria-label={t('nav.aria')} className="fixed inset-x-0 bottom-0 z-10 flex border-t border-mist-line bg-mist-card md:hidden">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${isActive ? 'text-fern' : 'text-bark'}`}>
              <Icon className="h-5 w-5" aria-hidden /> {t(label)}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
