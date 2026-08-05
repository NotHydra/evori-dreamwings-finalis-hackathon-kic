import * as React from "react"
import { CircleCheck } from "@/lib/icons"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { EntityChips } from "@/components/mine/readable-content"
import { useI18n } from "@/i18n/i18n"

/**
 * A demo action surfaced by Quick Actions or the AI Insight card. Read-only by
 * design: `run()` only mutates in-memory review state (no backend dispatch).
 */
export interface MineAction {
  id: string
  label: string
  description?: string
  icon?: React.ReactNode
  affectedCodes?: string[]
  variant?: "default" | "destructive"
  /** Invoked on confirm (or immediately when `confirm` is false). */
  run: () => void
  /** Show the confirm modal first. Defaults to true. */
  confirm?: boolean
}

/**
 * Shared confirm modal for an action. Controlled: the parent owns `action`
 * (set it to open, clear it to close). On confirm it runs the action, shows a
 * brief "logged" state, then closes, the only feedback channel since the app
 * has no toaster.
 */
export function ActionConfirmDialog({
  action,
  onClose,
}: {
  action: MineAction | null
  onClose: () => void
}) {
  const { t } = useI18n()
  // The transient "applied" state is keyed to the action it belongs to, so a
  // newly opened action starts un-applied without needing an effect to reset it.
  const [appliedFor, setAppliedFor] = React.useState<MineAction | null>(null)
  const applied = action != null && appliedFor === action

  const open = action != null

  const handleConfirm = () => {
    if (!action) return
    action.run()
    setAppliedFor(action)
    window.setTimeout(onClose, 900)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {action?.icon}
            {action?.label}
          </DialogTitle>
          {action?.description ? <DialogDescription>{action.description}</DialogDescription> : null}
        </DialogHeader>

        {action?.affectedCodes && action.affectedCodes.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
              {t("actions.affectedUnits")}
            </span>
            <EntityChips items={action.affectedCodes} />
          </div>
        ) : null}

        <p className="text-2xs text-muted-foreground">{t("actions.readOnlyNote")}</p>

        {applied ? (
          <div className="flex items-center gap-2 rounded-lg border border-success/25 bg-success-subtle px-3 py-2 text-sm font-medium text-success-foreground">
            <CircleCheck className="size-4" />
            {t("actions.applied", { label: action?.label ?? "" })}
          </div>
        ) : (
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>{t("actions.notNow")}</DialogClose>
            <Button variant={action?.variant ?? "default"} onClick={handleConfirm}>
              {t("actions.applyNow")}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
