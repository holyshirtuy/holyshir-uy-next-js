'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { localeCookie, themeCookie, localeTags, message, type Locale, type Message, type Theme } from '@/lib/site-language'

function savePreference(name: string, value: Locale | Theme) {
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
}

const Preferences = createContext<{
  locale: Locale; theme: Theme; changeLocale: (value: Locale) => void; changeTheme: (value: Theme) => void
} | null>(null)

export function SitePreferences({ initialLocale, initialTheme, children }: { initialLocale: Locale; initialTheme: Theme; children: ReactNode }) {
  const [locale, setLocale] = useState(initialLocale)
  const [theme, setTheme] = useState(initialTheme)

  function changeLocale(value: Locale) {
    savePreference(localeCookie, value)
    document.documentElement.lang = localeTags[value]
    setLocale(value)
  }

  function changeTheme(value: Theme) {
    savePreference(themeCookie, value)
    document.documentElement.dataset.theme = value
    setTheme(value)
  }

  return <Preferences.Provider value={{ locale, theme, changeLocale, changeTheme }}>{children}</Preferences.Provider>
}

export function useSitePreferences() {
  const state = useContext(Preferences)
  if (!state) throw new Error('SitePreferences is required')
  return { ...state, t: (key: Message) => message(state.locale, key) }
}

export function LanguageSwitcher() {
  const { locale, changeLocale, t } = useSitePreferences()
  return <label className="preference-label font-mono">{t('language')}
    <select value={locale} onChange={(event) => changeLocale(event.target.value === 'en' ? 'en' : 'es')}>
      <option value="es" lang="es">ES</option>
      <option value="en" lang="en">EN</option>
    </select>
  </label>
}

export function ThemeSwitcher() {
  const { theme, changeTheme, t } = useSitePreferences()
  return <label className="preference-label font-mono">{t('theme')}
    <select value={theme} onChange={(event) => {
      const value = event.target.value
      changeTheme(value === 'light' || value === 'dark' ? value : 'system')
    }}>
      <option value="system">{t('system')}</option>
      <option value="light">{t('light')}</option>
      <option value="dark">{t('dark')}</option>
    </select>
  </label>
}
