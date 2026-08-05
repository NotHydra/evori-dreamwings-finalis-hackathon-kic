import { useCopy, useTokenLabels } from "../../copy"
import { Block, SubCard, TokenTable } from "../../primitives"
import {
  FONT_FAMILY_TOKENS,
  FONT_SIZE_TOKENS,
  FONT_WEIGHT_TOKENS,
  TYPE_RHYTHM_TOKENS,
} from "../../token-registry"
import { DocSection } from "../doc-section"

export function TypographySection() {
  const { entries } = useCopy().sections.type
  const labels = useTokenLabels()

  return (
    <DocSection id="type" group="foundations">
      <div className="flex flex-col gap-8">
        <Block title="Family" description={entries.family}>
          <TokenTable tokens={FONT_FAMILY_TOKENS} preview="font" labels={labels} />
        </Block>
        <Block title="Size" description={entries.size}>
          <TokenTable tokens={FONT_SIZE_TOKENS} measure labels={labels} />
        </Block>
        <Block title="Weight" description={entries.weight}>
          <TokenTable tokens={FONT_WEIGHT_TOKENS} labels={labels} />
        </Block>
        <Block title="Rhythm" description={entries.rhythm}>
          <TokenTable tokens={TYPE_RHYTHM_TOKENS} labels={labels} />
        </Block>

        <Block title="Specimen" description={entries.specimen}>
          <div className="grid gap-4 lg:grid-cols-2">
            <SubCard title="Plus Jakarta Sans">
              <div className="flex flex-col gap-2">
                <span className="font-heading text-3xl font-bold tracking-tight">
                  Fuel ratio kontraktor
                </span>
                <span className="text-xl font-semibold">Konsumsi per aktivitas</span>
                <p className="text-sm text-muted-foreground">
                  Teks isi dibuat tenang dan padat untuk dasbor, tabel panjang, dan catatan teknis.
                </p>
                <span className="text-2xs font-bold tracking-wide text-muted-foreground uppercase">
                  Label dan keterangan
                </span>
              </div>
            </SubCard>
            <SubCard title="Fragment Mono">
              <div className="flex flex-col gap-2 font-mono text-sm">
                <span className="tabular-nums">total_fuel_ratio = 1.638368</span>
                <span className="tabular-nums">hauling 0.702778 L/BCM</span>
                <span className="text-signal tabular-nums">dewatering 0.402048 L/BCM</span>
              </div>
            </SubCard>
          </div>
        </Block>
      </div>
    </DocSection>
  )
}
