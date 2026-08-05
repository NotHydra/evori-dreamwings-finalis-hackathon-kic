import * as React from "react"

import { ActionConfirmDialog, type MineAction } from "@/components/mine/action-confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Trash2 } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const SHEET_PROPS: PropSpec[] = [
  { name: "side", type: '"top" | "right" | "bottom" | "left"', default: '"right"' },
]

const CONFIRM_PROPS: PropSpec[] = [
  { name: "action", type: "MineAction | null" },
  { name: "onClose", type: "() => void" },
]

const ACTION: MineAction = {
  id: "purge",
  label: "Hapus data periode",
  description: "Seluruh entri konsumsi pada periode 2026 akan dihapus dan tidak bisa dikembalikan.",
  affectedCodes: ["Loading", "Hauling", "Supporting", "Dewatering"],
  variant: "destructive",
  run: () => undefined,
}

export function DialogsSection() {
  const { entries } = useCopy().sections["overlay-dialogs"]
  const labels = useEntryLabels()
  const [pending, setPending] = React.useState<MineAction | null>(null)

  return (
    <DocSection id="overlay-dialogs" group="overlay">
      <div className="grid gap-6 lg:grid-cols-2">
        <ComponentEntry
          name="Dialog"
          purpose={entries.Dialog}
          importPath="@/components/ui/dialog"
          labels={labels}
        >
          <Dialog>
            <DialogTrigger render={<Button variant="outline">Buka dialog</Button>} />
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Gabungkan unit type</DialogTitle>
                <DialogDescription>
                  Penulisan D155A6R dan D155A-6R digabung supaya tidak terhitung dua kali.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter showCloseButton>
                <Button>Terapkan</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </ComponentEntry>

        <ComponentEntry
          name="Sheet"
          purpose={entries.Sheet}
          importPath="@/components/ui/sheet"
          props={SHEET_PROPS}
          labels={labels}
        >
          <Sheet>
            <SheetTrigger render={<Button variant="outline">Buka panel</Button>} />
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>Filter unit</SheetTitle>
                <SheetDescription>
                  Persempit daftar unit menurut aktivitas, kontraktor, dan periode.
                </SheetDescription>
              </SheetHeader>
              <div className="px-4 text-sm text-muted-foreground">Isi panel di sini.</div>
              <SheetFooter>
                <Button>Terapkan</Button>
                <SheetClose render={<Button variant="outline">Batal</Button>} />
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </ComponentEntry>

        <ComponentEntry
          name="ActionConfirmDialog"
          purpose={entries.ActionConfirmDialog}
          importPath="@/components/mine/action-confirm-dialog"
          props={CONFIRM_PROPS}
          labels={labels}
        >
          <Button variant="destructive" onClick={() => setPending(ACTION)}>
            <Trash2 data-icon="inline-start" />
            Hapus data periode
          </Button>
          <ActionConfirmDialog action={pending} onClose={() => setPending(null)} />
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
