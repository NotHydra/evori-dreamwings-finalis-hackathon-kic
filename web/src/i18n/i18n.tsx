import * as React from "react"

import { readJSON, STORAGE_KEYS, writeJSON } from "@/lib/storage"

import { translations, type TranslationKey } from "./translations"

export type Language = "id" | "en"

export type { TranslationKey }

type Vars = Record<string, string | number>

/** Indonesian is the default: the users and the judges of this system read
 *  Indonesian. English stays available for technical review. */
const DEFAULT_LANGUAGE: Language = "id"

function normalizeLanguage(value: unknown): Language {
  return value === "id" || value === "en" ? value : DEFAULT_LANGUAGE
}

function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? `{${key}}`))
}

interface I18nContextValue {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: TranslationKey, vars?: Vars) => string
  locale: "en-US" | "id-ID"
  formatDate: (date: Date, options?: Intl.DateTimeFormatOptions) => string
  formatTime: (date: Date, options?: Intl.DateTimeFormatOptions) => string
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
}

const I18nContext = React.createContext<I18nContextValue | null>(null)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = React.useState<Language>(() =>
    normalizeLanguage(readJSON<unknown>(STORAGE_KEYS.language, DEFAULT_LANGUAGE))
  )
  const locale = language === "id" ? "id-ID" : "en-US"

  React.useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const setLanguage = React.useCallback((next: Language) => {
    setLanguageState(next)
    writeJSON(STORAGE_KEYS.language, next)
  }, [])

  const value = React.useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      locale,
      t: (key, vars) => interpolate(translations[language][key] ?? translations.id[key], vars),
      formatDate: (date, options) => date.toLocaleDateString(locale, options),
      formatTime: (date, options) => date.toLocaleTimeString(locale, options),
      formatNumber: (value, options) => value.toLocaleString(locale, options),
    }),
    [language, locale, setLanguage]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n(): I18nContextValue {
  const ctx = React.useContext(I18nContext)
  if (!ctx) throw new Error("useI18n must be used within LanguageProvider")
  return ctx
}
