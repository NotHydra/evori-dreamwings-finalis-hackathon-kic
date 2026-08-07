import * as React from "react"

import { authApi, setAccessToken, setRefreshHandlers, setRefreshToken } from "@/lib/api"
import { isRole, type Role } from "@/lib/roles"
import { readJSON, remove, STORAGE_KEYS, writeJSON } from "@/lib/storage"

export interface Session {
  name: string
  email: string
  role: Role
  signedInAt: string
  accessToken?: string
  refreshToken?: string
}

interface SessionContextValue {
  session: Session | null
  signIn: (input: {
    email: string
    name?: string
    role: Role
    accessToken?: string
    refreshToken?: string
  }) => void
  signOut: () => void
  /** Switch role without signing out for the demo command palette. */
  setRole: (role: Role) => void
}

const SessionContext = React.createContext<SessionContextValue | null>(null)

function isSession(value: unknown): value is Session {
  if (typeof value !== "object" || value === null) return false
  const s = value as Partial<Session>
  return typeof s.name === "string" && typeof s.email === "string" && isRole(s.role)
}

function nameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "Pengguna"
  return (
    local
      .split(/[._-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || "Pengguna"
  )
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(() => {
    const stored = readJSON<unknown>(STORAGE_KEYS.session, null)
    if (!isSession(stored)) return null
    if (stored.accessToken) setAccessToken(stored.accessToken)
    if (stored.refreshToken) setRefreshToken(stored.refreshToken)
    return stored
  })

  const signIn = React.useCallback<SessionContextValue["signIn"]>(
    ({ email, name, role, accessToken, refreshToken }) => {
      const next: Session = {
        email,
        name: name?.trim() || nameFromEmail(email),
        role,
        signedInAt: new Date().toISOString(),
        accessToken,
        refreshToken,
      }
      setSession(next)
      setAccessToken(accessToken ?? null)
      setRefreshToken(refreshToken ?? null)
      writeJSON(STORAGE_KEYS.session, next)
    },
    []
  )

  const signOut = React.useCallback(() => {
    const refreshToken = session?.refreshToken
    if (refreshToken) void authApi.logout(refreshToken).catch(() => undefined)
    setSession(null)
    setAccessToken(null)
    setRefreshToken(null)
    remove(STORAGE_KEYS.session)
  }, [session])

  React.useEffect(() => {
    setRefreshHandlers(
      ({ accessToken, refreshToken }) => {
        setSession((previous) => {
          if (previous === null) return null
          const next = { ...previous, accessToken, refreshToken }
          writeJSON(STORAGE_KEYS.session, next)
          return next
        })
      },
      () => {
        setSession(null)
        setAccessToken(null)
        setRefreshToken(null)
        remove(STORAGE_KEYS.session)
      }
    )
    return () => setRefreshHandlers(null)
  }, [])

  const setRole = React.useCallback((role: Role) => {
    setSession((prev) => {
      if (!prev || prev.role === role) return prev
      const next = { ...prev, role }
      writeJSON(STORAGE_KEYS.session, next)
      return next
    })
  }, [])

  const value = React.useMemo<SessionContextValue>(
    () => ({ session, signIn, signOut, setRole }),
    [session, signIn, signOut, setRole]
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSession(): SessionContextValue {
  const ctx = React.useContext(SessionContext)
  if (!ctx) throw new Error("useSession must be used within SessionProvider")
  return ctx
}
