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

import { Section, SubCard } from "../primitives"

const steps = [
  { label: "Upload", meta: "data received", state: "done" },
  { label: "Normalisasi", meta: "in progress", state: "active" },
  { label: "Haul cycle", meta: "blocked, road", state: "blocked" },
  { label: "Reconcile", meta: "not started", state: "upcoming" },
] as const

const dot: Record<string, string> = {
  done: "bg-success text-white",
  active: "bg-primary text-primary-foreground",
  blocked: "bg-destructive text-destructive-foreground",
  upcoming: "bg-muted text-muted-foreground",
}

export function NavigationSection() {
  return (
    <Section
      id="navigation"
      kicker="10. Navigation"
      title="Breadcrumb, pagination, and stepper"
      lead="Hierarchical trails, paged data, and a lifecycle stepper for the data intake pipeline."
    >
      <div className="flex flex-col gap-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <SubCard title="Breadcrumb">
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
                  <BreadcrumbPage>HD-04</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </SubCard>

          <SubCard title="Pagination">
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
                  <PaginationLink href="#">3</PaginationLink>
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
          </SubCard>
        </div>

        <SubCard title="Stepper" description="data intake lifecycle">
          <ol className="flex flex-col gap-4 sm:flex-row sm:gap-2">
            {steps.map((s, i) => (
              <li key={s.label} className="flex flex-1 items-start gap-3 sm:flex-col sm:gap-2">
                <div className="flex items-center gap-3 sm:w-full">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-2xs font-bold",
                      dot[s.state]
                    )}
                  >
                    {s.state === "done" ? (
                      <Check className="size-3.5" />
                    ) : s.state === "blocked" ? (
                      <Lock className="size-3" />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="hidden h-px flex-1 bg-border sm:block" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{s.label}</span>
                  <span className="text-2xs text-muted-foreground">{s.meta}</span>
                </div>
              </li>
            ))}
          </ol>
        </SubCard>
      </div>
    </Section>
  )
}
