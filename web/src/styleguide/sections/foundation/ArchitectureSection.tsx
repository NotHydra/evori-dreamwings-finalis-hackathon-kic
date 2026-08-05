import { ArrowDown } from "@/lib/icons"

import { useCopy, useTokenLabels } from "../../copy"
import { Block, TokenTable } from "../../primitives"
import {
  COMPONENT_BUTTON_TOKENS,
  RED_RAMP,
  SEMANTIC_BRAND_TOKENS,
  SEMANTIC_TEXT_TOKENS,
} from "../../token-registry"
import { DocSection } from "../doc-section"

const PRIMITIVE_SAMPLE = RED_RAMP.slice(5, 9)
const SEMANTIC_SAMPLE = [...SEMANTIC_BRAND_TOKENS, ...SEMANTIC_TEXT_TOKENS]

const LAYERS = [
  { key: "primitive", label: "--color-red-*", tone: "text-signal" },
  { key: "semantic", label: "--color-brand-*", tone: "text-foreground" },
  { key: "component", label: "--component-button-*", tone: "text-foreground" },
  { key: "shadcn", label: "--primary", tone: "text-muted-foreground" },
] as const

export function ArchitectureSection() {
  const { entries } = useCopy().sections.architecture
  const labels = useTokenLabels()

  return (
    <DocSection id="architecture" group="foundations">
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-2">
          {LAYERS.map(({ key, label, tone }, index) => (
            <div key={key} className="flex flex-col gap-2">
              <div className="rounded-lg bg-card p-4 ring-1 ring-foreground/10">
                <code className={`font-mono text-xs font-semibold ${tone}`}>{label}</code>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{entries[key]}</p>
              </div>
              {index < LAYERS.length - 1 ? (
                <ArrowDown className="size-4 self-center text-muted-foreground" />
              ) : null}
            </div>
          ))}
        </div>

        <Block title="Primitive" description={entries.primitive}>
          <TokenTable tokens={PRIMITIVE_SAMPLE} preview="color" labels={labels} />
        </Block>
        <Block title="Semantic" description={entries.semantic}>
          <TokenTable tokens={SEMANTIC_SAMPLE} preview="color" labels={labels} />
        </Block>
        <Block title="Component" description={entries.component}>
          <TokenTable tokens={COMPONENT_BUTTON_TOKENS} preview="color" labels={labels} />
        </Block>
      </div>
    </DocSection>
  )
}
