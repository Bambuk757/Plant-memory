import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { buildI18n, getLang, type Lang, setCurrentLang } from './index'

type I18n = ReturnType<typeof buildI18n>

const Ctx = createContext<I18n>(buildI18n(getLang(), () => {}))

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getLang)

  const setLang = useCallback((next: Lang) => {
    setCurrentLang(next) // сразу обновляем язык для кода вне React (ошибки API)
    setLangState(next)
  }, [])

  const value = useMemo(() => buildI18n(lang, setLang), [lang, setLang])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useI18n = () => useContext(Ctx)
