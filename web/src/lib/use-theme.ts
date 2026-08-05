import { useCallback, useEffect, useState } from "react"

import { STORAGE_KEYS } from "@/lib/storage"

/** What the user picked. `system` follows the OS preference. */
export type ThemePref = "light" | "dark" | "system"
/** The theme actually applied to the document (never `system`). */
export type ResolvedTheme = "light" | "dark"

const MEDIA = "(prefers-color-scheme: dark)"

function getInitialPref(): ThemePref {
  if (typeof window === "undefined") return "light"
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.theme)
    if (stored === "dark" || stored === "light" || stored === "system") {
      return stored
    }
  } catch {
    /* ignore */
  }
  return "light"
}

function systemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light"
  return window.matchMedia(MEDIA).matches ? "dark" : "light"
}

function resolve(pref: ThemePref): ResolvedTheme {
  return pref === "system" ? systemTheme() : pref
}

/** Toggles the `dark` class on <html> and persists the choice. Supports a
 *  `system` preference that follows the OS and live-updates with it. Matches the
 *  `@custom-variant dark` + `.dark {...}` token block in index.css. */
export function useTheme() {
  const [theme, setThemeState] = useState<ThemePref>(getInitialPref)
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolve(getInitialPref())
  )

  // Apply and persist whenever the preference changes. When on `system`, also
  // re-apply when the OS theme flips.
  useEffect(() => {
    const apply = () => {
      const next = resolve(theme)
      setResolvedTheme(next)
      document.documentElement.classList.toggle("dark", next === "dark")
    }
    apply()

    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme)
    } catch {
      /* ignore */
    }

    if (theme !== "system") return
    const mq = window.matchMedia(MEDIA)
    mq.addEventListener("change", apply)
    return () => mq.removeEventListener("change", apply)
  }, [theme])

  const setTheme = useCallback((next: ThemePref) => setThemeState(next), [])

  // Flip between light and dark based on what is currently showing. This leaves
  // `system` behind on purpose, because it is an explicit pick.
  const toggle = useCallback(() => {
    setThemeState(resolve(theme) === "dark" ? "light" : "dark")
  }, [theme])

  return { theme, resolvedTheme, setTheme, toggle }
}
