/**
 * Thin localStorage wrapper. Every read is defensive: a corrupted or absent
 * entry falls back to the caller's default instead of throwing, so a bad value
 * left over from an older build can never break app start-up.
 */

export const STORAGE_KEYS = {
  session: "kic-fr.session",
  language: "kic-fr.language",
  theme: "kic-fr.theme",
} as const

export function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* quota exceeded or storage disabled: not worth breaking the UI over */
  }
}

export function remove(key: string): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}
