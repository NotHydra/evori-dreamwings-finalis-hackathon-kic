import * as React from "react"

import { EntityChips } from "@/components/mine/readable-content"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useI18n } from "@/i18n/i18n"
import { CircleCheck } from "@/lib/icons"

export interface MineAction {
  id: string
  label: string
  description?: string
  icon?: React.ReactNode
  affectedCodes?: string[]
  variant?: "default" | "destructive"
  run: () => void
  /** Show the confirm modal first. Defaults to true. */
  confirm?: boolean
}

export function ActionConfirmDialog({
  action,
  onClose,
}: {
  action: MineAction | null
  onClose: () => void
}) {
  const { t } = useI18n()
  // Keyed to its action so a newly opened one starts un-applied without an effect.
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
    <AlertDialog open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          {action?.icon ? <AlertDialogMedia>{action.icon}</AlertDialogMedia> : null}
          <AlertDialogTitle>{action?.label}</AlertDialogTitle>
          {action?.description ? (
            <AlertDialogDescription>{action.description}</AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>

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
          <AlertDialogFooter>
            <AlertDialogCancel>{t("actions.notNow")}</AlertDialogCancel>
            <AlertDialogAction variant={action?.variant ?? "default"} onClick={handleConfirm}>
              {t("actions.applyNow")}
            </AlertDialogAction>
          </AlertDialogFooter>
        )}
      </AlertDialogContent>
    </AlertDialog>
  )
}
