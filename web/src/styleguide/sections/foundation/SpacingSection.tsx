import { useCopy, useTokenLabels } from "../../copy"
import { Block, TokenTable } from "../../primitives"
import { SPACING_TOKENS } from "../../token-registry"
import { DocSection } from "../doc-section"

const BASE = ["--spacing"]

export function SpacingSection() {
  const { entries } = useCopy().sections.spacing
  const labels = useTokenLabels()

  return (
    <DocSection id="spacing" group="foundations">
      <div className="flex flex-col gap-8">
        <Block title="Base" description={entries.base}>
          <TokenTable tokens={BASE} measure preview="space" labels={labels} />
        </Block>
        <Block title="Scale" description={entries.scale}>
          <TokenTable tokens={SPACING_TOKENS} measure preview="space" labels={labels} />
        </Block>
      </div>
    </DocSection>
  )
}
