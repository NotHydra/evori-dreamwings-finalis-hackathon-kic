import * as React from "react"

import { MineSegmentedControl } from "@/components/mine/segmented-control"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { useI18n } from "@/i18n/i18n"
import { isMockMode } from "@/lib/api"
import { Lock, ShieldCheck, User } from "@/lib/icons"
import { type Role, ROLES } from "@/lib/roles"
import { useSession } from "@/state/session-store"

const ROLE_ICON: Record<Role, typeof User> = { admin: ShieldCheck, user: User }
const ROLE_LABEL_KEY = { admin: "role.admin", user: "role.user" } as const

export function RoleIsland() {
  const { session, setRole } = useSession()
  const { t } = useI18n()
  const [open, setOpen] = React.useState(false)
  if (!session) return null
  const role = session.role
  const ActiveIcon = ROLE_ICON[role]

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              aria-label={t("role.switch")}
              className="pointer-events-auto h-auto rounded-full border-border/70 bg-card/80 px-3 py-2 shadow-lg backdrop-blur-md"
            />
          }
        >
          <span className="relative flex size-1.5 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal opacity-60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-signal" />
          </span>
          <ActiveIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="text-2xs font-bold tracking-wide uppercase">
            {t(ROLE_LABEL_KEY[role])}
          </span>
        </PopoverTrigger>
        <PopoverContent side="top" align="center" sideOffset={8} className="w-auto">
          <PopoverTitle className="flex items-center gap-1.5 text-2xs font-bold tracking-wider text-muted-foreground uppercase">
            <Lock className="size-3" aria-hidden />
            {t("role.title")}
          </PopoverTitle>
          {isMockMode() ? (
            <MineSegmentedControl
              value={role}
              onValueChange={(next) => {
                setRole(next)
                setOpen(false)
              }}
              ariaLabel={t("role.switch")}
              options={ROLES.map((option) => {
                const Icon = ROLE_ICON[option]
                return {
                  value: option,
                  label: t(ROLE_LABEL_KEY[option]),
                  icon: <Icon className="size-3.5" />,
                }
              })}
            />
          ) : null}
        </PopoverContent>
      </Popover>
    </div>
  )
}
