import type { MineAction } from "@/components/mine/action-confirm-dialog"
import { QuickActions } from "@/components/mine/quick-actions"
import { Download, RefreshCw, Trash2 } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec, Specimen } from "../../primitives"
import { DocSection } from "../doc-section"

const PROPS: PropSpec[] = [
  { name: "actions", type: "MineAction[]" },
  { name: "maxInline", type: "number", default: "1" },
  { name: "size", type: '"xs" | "sm" | "default"', default: '"sm"' },
]

const ACTIONS: MineAction[] = [
  {
    id: "recalculate",
    label: "Hitung ulang fuel ratio",
    icon: <RefreshCw />,
    run: () => undefined,
  },
  {
    id: "export",
    label: "Ekspor rekap periode",
    icon: <Download />,
    run: () => undefined,
  },
  {
    id: "reset",
    label: "Hapus data periode",
    description: "Seluruh entri konsumsi pada periode ini akan dihapus.",
    icon: <Trash2 />,
    variant: "destructive",
    confirm: true,
    run: () => undefined,
  },
]

export function QuickActionsSection() {
  const { entries } = useCopy().sections["action-quick"]
  const labels = useEntryLabels()

  return (
    <DocSection id="action-quick" group="action">
      <ComponentEntry
        name="QuickActions"
        purpose={entries.QuickActions}
        importPath="@/components/mine/quick-actions"
        props={PROPS}
        labels={labels}
      >
        <Specimen label="maxInline 1">
          <QuickActions actions={ACTIONS} />
        </Specimen>
        <Specimen label="maxInline 3">
          <QuickActions actions={ACTIONS} maxInline={3} />
        </Specimen>
      </ComponentEntry>
    </DocSection>
  )
}
