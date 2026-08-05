import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Check, Lock } from "@/lib/icons"
import { cn } from "@/lib/utils"

import { useCopy, useEntryLabels } from "../../copy"
import { ComponentEntry, type PropSpec } from "../../primitives"
import { DocSection } from "../doc-section"

const LINK_PROPS: PropSpec[] = [{ name: "isActive", type: "boolean", default: "false" }]

const STEPS = [
  { label: "Unggah", meta: "data diterima", state: "done" },
  { label: "Normalisasi", meta: "sedang berjalan", state: "active" },
  { label: "Hitung", meta: "menunggu", state: "blocked" },
  { label: "Rekonsiliasi", meta: "belum mulai", state: "upcoming" },
] as const

const DOT: Record<string, string> = {
  done: "bg-success text-white",
  active: "bg-primary text-primary-foreground",
  blocked: "bg-destructive text-destructive-foreground",
  upcoming: "bg-muted text-muted-foreground",
}

export function NavControlsSection() {
  const { entries } = useCopy().sections["nav-controls"]
  const labels = useEntryLabels()

  return (
    <DocSection id="nav-controls" group="navigation">
      <div className="flex flex-col gap-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <ComponentEntry
            name="Breadcrumb"
            purpose={entries.Breadcrumb}
            importPath="@/components/ui/breadcrumb"
            labels={labels}
          >
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink href="#">Dashboard</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink href="#">Kontraktor</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Hauling</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </ComponentEntry>

          <ComponentEntry
            name="Pagination"
            purpose={entries.Pagination}
            importPath="@/components/ui/pagination"
            props={LINK_PROPS}
            labels={labels}
          >
            <Pagination className="justify-start">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious href="#" />
                </PaginationItem>
                <PaginationItem>
                  <PaginationLink href="#" isActive>
                    1
                  </PaginationLink>
                </PaginationItem>
                <PaginationItem>
                  <PaginationLink href="#">2</PaginationLink>
                </PaginationItem>
                <PaginationItem>
                  <PaginationEllipsis />
                </PaginationItem>
                <PaginationItem>
                  <PaginationLink href="#">12</PaginationLink>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext href="#" />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </ComponentEntry>
        </div>

        <ComponentEntry name="Stepper" purpose={entries.Stepper} labels={labels}>
          <ol className="flex w-full flex-col gap-4 sm:flex-row sm:gap-2">
            {STEPS.map((step, index) => (
              <li key={step.label} className="flex flex-1 items-start gap-3 sm:flex-col sm:gap-2">
                <div className="flex items-center gap-3 sm:w-full">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-2xs font-bold",
                      DOT[step.state]
                    )}
                  >
                    {step.state === "done" ? (
                      <Check className="size-3.5" />
                    ) : step.state === "blocked" ? (
                      <Lock className="size-3" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="hidden h-px flex-1 bg-border sm:block" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{step.label}</span>
                  <span className="text-2xs text-muted-foreground">{step.meta}</span>
                </div>
              </li>
            ))}
          </ol>
        </ComponentEntry>
      </div>
    </DocSection>
  )
}
