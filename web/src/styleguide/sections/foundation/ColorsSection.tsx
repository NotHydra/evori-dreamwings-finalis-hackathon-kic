import { useCopy, useTokenLabels } from "../../copy"
import { Block, TokenTable } from "../../primitives"
import {
  BRAND_TOKENS,
  CHART_TOKENS,
  COAL_RAMP,
  RED_RAMP,
  SIDEBAR_TOKENS,
  STATE_TOKENS,
  SURFACE_TOKENS,
} from "../../token-registry"
import { DocSection } from "../doc-section"

export function ColorsSection() {
  const { entries } = useCopy().sections.colors
  const labels = useTokenLabels()

  return (
    <DocSection id="colors" group="foundations">
      <div className="flex flex-col gap-8">
        <Block title="Surface" description={entries.surface}>
          <TokenTable tokens={SURFACE_TOKENS} preview="color" labels={labels} />
        </Block>
        <Block title="Brand" description={entries.brand}>
          <TokenTable tokens={BRAND_TOKENS} preview="color" labels={labels} />
        </Block>
        <Block title="State" description={entries.state}>
          <TokenTable tokens={STATE_TOKENS} preview="color" labels={labels} />
        </Block>
        <Block title="Chart" description={entries.chart}>
          <TokenTable tokens={CHART_TOKENS} preview="color" labels={labels} />
        </Block>
        <Block title="Sidebar" description={entries.sidebar}>
          <TokenTable tokens={SIDEBAR_TOKENS} preview="color" labels={labels} />
        </Block>
        <Block title="Red ramp" description={entries.red}>
          <TokenTable tokens={RED_RAMP} preview="color" labels={labels} />
        </Block>
        <Block title="Coal ramp" description={entries.coal}>
          <TokenTable tokens={COAL_RAMP} preview="color" labels={labels} />
        </Block>
      </div>
    </DocSection>
  )
}
