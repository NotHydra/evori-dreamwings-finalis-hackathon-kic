import { EmptyState } from "@/components/mine/empty-state"
import { RouteFallback } from "@/components/mine/route-fallback"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { CircleAlert, CircleCheck, Inbox, Info, TriangleAlert } from "@/lib/icons"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const ALERT_PROPS: PropSpec[] = [
  { name: "variant", type: '"default" | "destructive"', default: '"default"' },
]

const PROGRESS_PROPS: PropSpec[] = [
  { name: "value", type: "number | null" },
  { name: "max", type: "number", default: "100" },
]

const SKELETON_PROPS: PropSpec[] = [{ name: "className", type: "string" }]

const EMPTY_PROPS: PropSpec[] = [
  { name: "title", type: "string" },
  { name: "hint", type: "string" },
  { name: "icon", type: "ReactNode" },
]

export function FeedbackSection() {
  const { entries } = useCopy().sections["status-feedback"]
  const labels = useEntryLabels()

  return (
    <DocSection id="status-feedback" group="status">
      <div className="flex flex-col gap-6">
        <ComponentEntry
          name="Alert"
          purpose={entries.Alert}
          importPath="@/components/ui/alert"
          props={ALERT_PROPS}
          labels={labels}
        >
          <div className="grid w-full gap-3 sm:grid-cols-2">
            <Alert>
              <Info />
              <AlertTitle>Informasi</AlertTitle>
              <AlertDescription>Data referensi diperbarui 4 menit lalu.</AlertDescription>
            </Alert>
            <Alert className="border-success/30 bg-success-subtle text-success-foreground">
              <CircleCheck />
              <AlertTitle>Sesuai target</AlertTitle>
              <AlertDescription className="text-success-foreground/80">
                Seluruh tabel referensi periode 2026 termuat.
              </AlertDescription>
            </Alert>
            <Alert className="border-warning/40 bg-warning-subtle text-warning-foreground">
              <TriangleAlert />
              <AlertTitle>Perlu perhatian</AlertTitle>
              <AlertDescription className="text-warning-foreground/80">
                Fuel ratio hauling 12 persen di atas acuan.
              </AlertDescription>
            </Alert>
            <Alert variant="destructive">
              <CircleAlert />
              <AlertTitle>Perhitungan gagal</AlertTitle>
              <AlertDescription>Produksi tahunan bernilai nol, pembagi tidak sah.</AlertDescription>
            </Alert>
          </div>
        </ComponentEntry>

        <div className="grid gap-6 lg:grid-cols-2">
          <ComponentEntry
            name="Progress"
            purpose={entries.Progress}
            importPath="@/components/ui/progress"
            props={PROGRESS_PROPS}
            labels={labels}
          >
            <Progress value={72} className="w-full">
              <ProgressLabel>Kelengkapan data</ProgressLabel>
              <ProgressValue />
            </Progress>
          </ComponentEntry>

          <ComponentEntry
            name="Skeleton"
            purpose={entries.Skeleton}
            importPath="@/components/ui/skeleton"
            props={SKELETON_PROPS}
            labels={labels}
          >
            <div className="flex w-full flex-col gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-20 w-full" />
            </div>
          </ComponentEntry>

          <ComponentEntry
            name="EmptyState"
            purpose={entries.EmptyState}
            importPath="@/components/mine/empty-state"
            props={EMPTY_PROPS}
            labels={labels}
          >
            <EmptyState
              icon={<Inbox />}
              title="Belum ada entri konsumsi"
              hint="Tambahkan data periode untuk mulai menghitung fuel ratio."
            />
          </ComponentEntry>

          <ComponentEntry
            name="RouteFallback"
            purpose={entries.RouteFallback}
            importPath="@/components/mine/route-fallback"
            labels={labels}
          >
            <div className="w-full">
              <RouteFallback />
            </div>
          </ComponentEntry>
        </div>
      </div>
    </DocSection>
  )
}
