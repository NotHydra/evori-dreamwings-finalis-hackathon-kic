import * as React from "react"
import { MoreHorizontalIcon } from "@/lib/icons"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ActionConfirmDialog, type MineAction } from "@/components/mine/action-confirm-dialog"
import { useI18n } from "@/i18n/i18n"

/**
 * Page-level Quick Actions cluster: a few inline buttons plus an overflow menu.
 * Owns the confirm modal: clicking an action with `confirm !== false` opens
 * `ActionConfirmDialog`; otherwise it runs immediately. Drop it into a page
 * header's right slot.
 */
export function QuickActions({
  actions,
  maxInline = 1,
  size = "sm",
}: {
  actions: MineAction[]
  maxInline?: number
  size?: "xs" | "sm" | "default"
}) {
  const { t } = useI18n()
  const [pending, setPending] = React.useState<MineAction | null>(null)

  if (actions.length === 0) return null

  const trigger = (action: MineAction) => {
    if (action.confirm === false) action.run()
    else setPending(action)
  }

  const inline = actions.slice(0, maxInline)
  const overflow = actions.slice(maxInline)

  return (
    <>
      <div className="flex items-center gap-2">
        {inline.map((action) => (
          <Button
            key={action.id}
            size={size}
            variant={action.variant ?? "outline"}
            onClick={() => trigger(action)}
          >
            {action.icon}
            {action.label}
          </Button>
        ))}

        {overflow.length > 0 ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button size={size === "default" ? "icon" : "icon-sm"} variant="outline" aria-label={t("actions.more")} />
              }
            >
              <MoreHorizontalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuLabel>{t("actions.title")}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {overflow.map((action) => (
                <DropdownMenuItem
                  key={action.id}
                  variant={action.variant === "destructive" ? "destructive" : "default"}
                  onClick={() => trigger(action)}
                >
                  {action.icon}
                  {action.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      <ActionConfirmDialog action={pending} onClose={() => setPending(null)} />
    </>
  )
}
