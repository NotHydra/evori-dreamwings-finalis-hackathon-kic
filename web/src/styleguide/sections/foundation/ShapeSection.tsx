import { useCopy, useTokenLabels } from "../../copy"
import { Block, TokenTable } from "../../primitives"
import { RADIUS_TOKENS, SHADOW_RECIPE_TOKENS, SHADOW_TOKENS } from "../../token-registry"
import { DocSection } from "../doc-section"

const RADIUS = ["--radius", ...RADIUS_TOKENS]

export function ShapeSection() {
  const { entries } = useCopy().sections.shape
  const labels = useTokenLabels()

  return (
    <DocSection id="shape" group="foundations">
      <div className="flex flex-col gap-8">
        <Block title="Radius" description={entries.radius}>
          <TokenTable tokens={RADIUS} measure preview="radius" labels={labels} />
        </Block>
        <Block title="Shadow recipe" description={entries.recipe}>
          <TokenTable tokens={SHADOW_RECIPE_TOKENS} labels={labels} />
        </Block>
        <Block title="Elevation" description={entries.shadow}>
          <TokenTable tokens={SHADOW_TOKENS} preview="shadow" labels={labels} />
        </Block>
      </div>
    </DocSection>
  )
}
