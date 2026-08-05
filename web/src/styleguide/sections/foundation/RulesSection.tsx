import { Check, X } from "@/lib/icons"

import { useCopy } from "../../copy"
import { Inline } from "../../primitives"
import { DocSection } from "../doc-section"

export function RulesSection() {
  const copy = useCopy()

  return (
    <DocSection id="rules" group="foundations">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-xl bg-card p-5 ring-1 ring-success/25">
          <div className="flex items-center gap-2">
            <Check className="size-4 text-success-foreground" />
            <span className="font-heading text-sm font-semibold">{copy.ui.do}</span>
          </div>
          <ul className="flex flex-col gap-2">
            {copy.rules.do.map((rule) => (
              <li key={rule} className="text-xs leading-relaxed text-muted-foreground">
                <Inline text={rule} />
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3 rounded-xl bg-card p-5 ring-1 ring-destructive/25">
          <div className="flex items-center gap-2">
            <X className="size-4 text-destructive-text" />
            <span className="font-heading text-sm font-semibold">{copy.ui.dont}</span>
          </div>
          <ul className="flex flex-col gap-2">
            {copy.rules.dont.map((rule) => (
              <li key={rule} className="text-xs leading-relaxed text-muted-foreground">
                <Inline text={rule} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </DocSection>
  )
}
