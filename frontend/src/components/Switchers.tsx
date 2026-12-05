import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { LANGS } from '../i18n'
import { useI18n } from '../i18n/LanguageContext'

const LABELS = { ru: 'РУС', ky: 'КЫР' } as const

/** Переключатели языка и темы. Стилизованы под тёмно-зелёную панель (боковое меню и шапка). */
export function Switchers() {
  const { theme, toggleTheme } = useTheme()
  const { lang, setLang, t } = useI18n()
  const themeLabel = theme === 'dark' ? t('theme.toLight') : t('theme.toDark')

  return (
    <div className="flex items-center gap-2">
      <div role="group" aria-label={t('lang.label')}
        className="flex overflow-hidden rounded-lg border border-white/25 text-xs font-semibold">
        {LANGS.map((l) => (
          <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}
            className={`px-2.5 py-1.5 transition-colors ${lang === l ? 'bg-white/25 text-white' : 'text-white/70 hover:bg-white/10'}`}>
            {LABELS[l]}
          </button>
        ))}
      </div>
      <button type="button" onClick={toggleTheme} aria-label={themeLabel} title={themeLabel}
        className="rounded-lg border border-white/25 p-1.5 text-white/80 transition-colors hover:bg-white/10">
        {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
      </button>
    </div>
  )
}
