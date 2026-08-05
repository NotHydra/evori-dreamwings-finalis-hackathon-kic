import * as React from "react"

import { Lock, ShieldCheck, User } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { ROLES, type Role } from "@/lib/roles"
import { useSession } from "@/state/session-store"
import { useI18n } from "@/i18n/i18n"

const ROLE_ICON: Record<Role, typeof User> = {
  admin: ShieldCheck,
  user: User,
}

const ROLE_LABEL_KEY = {
  admin: "role.admin",
  user: "role.user",
} as const

/**
 * Floating role switcher.
 *
 * Collapsed it is a small pill showing the active role. Click (or focus) and it
 * expands into a segmented control over the two roles, then settles back. The
 * switch is instant and in place: the sidebar re-filters without a reload and
 * without a trip through the sign-in page, which is what makes the difference
 * between roles demonstrable in a couple of seconds.
 *
 * It sits above the content in a fixed layer so it never scrolls away, and it is
 * width-animated rather than mounted/unmounted so the expand reads as one object
 * changing shape instead of two elements swapping.
 */
export function RoleIsland() {
  const { session, setRole } = useSession()
  const { t } = useI18n()
  const [open, setOpen] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)

  // Collapse when focus or the pointer leaves the island entirely.
  React.useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  if (!session) return null

  const role = session.role
  const ActiveIcon = ROLE_ICON[role]

  return (
    <div
      ref={rootRef}
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
    >
      <div
        onMouseLeave={() => setOpen(false)}
        className={cn(
          "pointer-events-auto flex items-center gap-1 rounded-full border border-border/70 bg-card/80 p-1 shadow-lg backdrop-blur-md",
          "transition-[width,background-color] duration-300 ease-out"
        )}
      >
        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t("role.switch")}
            className="flex items-center gap-2 rounded-full px-3 py-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="relative flex size-1.5 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-signal" />
            </span>
            <ActiveIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="text-2xs font-bold tracking-wide text-foreground uppercase">
              {t(ROLE_LABEL_KEY[role])}
            </span>
          </button>
        ) : (
          <div className="flex items-center gap-1">
            <span className="flex items-center gap-1.5 py-1.5 pr-1 pl-3 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
              <Lock className="size-3" aria-hidden />
              {t("role.title")}
            </span>
            {ROLES.map((r) => {
              const Icon = ROLE_ICON[r]
              const isActive = r === role
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRole(r)
                    setOpen(false)
                  }}
                  aria-pressed={isActive}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-2xs font-bold tracking-wide uppercase transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    isActive
                      ? "bg-signal text-signal-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden />
                  {t(ROLE_LABEL_KEY[r])}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
