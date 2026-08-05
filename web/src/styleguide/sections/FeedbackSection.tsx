import { CircleAlert, CircleCheck, Inbox, Info, TriangleAlert } from "@/lib/icons"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Section, SubCard } from "../primitives"

export function FeedbackSection() {
  return (
    <Section
      id="feedback"
      kicker="11. Feedback"
      title="Alerts, overlays, and loading"
      lead="State colors carry meaning: warning for attention, danger for critical incidents. Reserve primary red for active or brand emphasis."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Alerts" className="lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <Alert>
              <Info />
              <AlertTitle>Heads up</AlertTitle>
              <AlertDescription>Weather data refreshed 4 minutes ago.</AlertDescription>
            </Alert>
            <Alert className="border-success/30 bg-success-subtle text-success-foreground">
              <CircleCheck />
              <AlertTitle>On track</AlertTitle>
              <AlertDescription className="text-success-foreground/80">
                Reference tables loaded for the 2026 period.
              </AlertDescription>
            </Alert>
            <Alert className="border-warning/40 bg-warning-subtle text-warning-foreground">
              <TriangleAlert />
              <AlertTitle>Operational warning</AlertTitle>
              <AlertDescription className="text-warning-foreground/80">
                Queue building at Loading Point B.
              </AlertDescription>
            </Alert>
            <Alert variant="destructive">
              <CircleAlert />
              <AlertTitle>Critical incident</AlertTitle>
              <AlertDescription>Conveyor CV-12 stopped: risk 0.91.</AlertDescription>
            </Alert>
          </div>
        </SubCard>

        <SubCard title="Overlays">
          <div className="flex flex-wrap items-center gap-3">
            <Dialog>
              <DialogTrigger render={<Button variant="outline">Open dialog</Button>} />
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Reassign units</DialogTitle>
                  <DialogDescription>
                    Merge the D155A6R and D155A-6R spellings to stop double counting.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter showCloseButton>
                  <Button>Apply recommendation</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Tooltip>
              <TooltipTrigger render={<Button variant="ghost">Hover for tooltip</Button>} />
              <TooltipContent>Operational Health Score</TooltipContent>
            </Tooltip>
          </div>
        </SubCard>

        <SubCard title="Progress & loading">
          <Progress value={72}>
            <ProgressLabel>Operational health</ProgressLabel>
            <ProgressValue />
          </Progress>
          <div className="flex flex-col gap-2 pt-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-20 w-full" />
          </div>
        </SubCard>

        <SubCard title="Empty state" className="lg:col-span-2">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-accent text-primary">
              <Inbox className="size-5" />
            </div>
            <div className="font-heading text-sm font-semibold">No active incidents</div>
            <p className="max-w-xs text-xs text-muted-foreground">
              All unit types resolve to a single canonical name.
            </p>
            <Button size="sm" variant="outline">
              View history
            </Button>
          </div>
        </SubCard>
      </div>
    </Section>
  )
}
