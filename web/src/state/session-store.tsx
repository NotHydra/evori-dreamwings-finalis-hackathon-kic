/**
 * Session store.
 *
 * Deliberately small: who is signed in and with which role, nothing else.
 * Domain state belongs to the features that own it, not here. The session is
 * persisted so a page refresh does not drop the user back to the sign-in page
 * mid-demo.
 */

import * as React from "react"

import { isRole, type Role } from "@/lib/roles"
import { readJSON, remove, STORAGE_KEYS, writeJSON } from "@/lib/storage"

export interface Session {
  name: string
  email: string
  role: Role
  signedInAt: string
}

interface SessionContextValue {
  session: Session | null
  signIn: (input: { email: string; name?: string; role: Role }) => void
  signOut: () => void
  /** Switch role without signing out. Drives the floating role switcher. */
  setRole: (role: Role) => void
}

const SessionContext = React.createContext<SessionContextValue | null>(null)

function isSession(value: unknown): value is Session {
  if (typeof value !== "object" || value === null) return false
  const s = value as Partial<Session>
  return typeof s.name === "string" && typeof s.email === "string" && isRole(s.role)
}

/** Derive a display name from an email local part: `budi.santoso` to `Budi Santoso`. */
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
    return isSession(stored) ? stored : null
  })

  const signIn = React.useCallback<SessionContextValue["signIn"]>(({ email, name, role }) => {
    const next: Session = {
      email,
      name: name?.trim() || nameFromEmail(email),
      role,
      signedInAt: new Date().toISOString(),
    }
    setSession(next)
    writeJSON(STORAGE_KEYS.session, next)
  }, [])

  const signOut = React.useCallback(() => {
    setSession(null)
    remove(STORAGE_KEYS.session)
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
