import { Injectable } from "@nestjs/common"

import type { InsightPayload, InsightPayloadInput, NumericFigure } from "./insight.types"
import { summarizeFlags } from "./rule-engine"

function figure(value: number | null, unit: string): NumericFigure | undefined {
  return value === null || !Number.isFinite(value) ? undefined : { value, unit }
}

@Injectable()
export class InsightPayloadBuilder {
  build(input: InsightPayloadInput): InsightPayload {
    const figures: Record<string, NumericFigure> = {}
    const candidates: Array<[string, NumericFigure | undefined]> = [
      ["fr_actual", figure(input.snapshot.frActual, "L/BCM")],
      ["fr_baseline", figure(input.snapshot.frBaseline, "L/BCM")],
      ["deviation_pct", figure(input.snapshot.deviationPct, "%")],
      ["fuel_liters", figure(input.snapshot.fuelLiters, "L")],
      ["production_bcm", figure(input.snapshot.productionBcm, "BCM")],
    ]
    for (const [key, value] of candidates) if (value !== undefined) figures[key] = value
    Object.assign(figures, input.extraFigures ?? {})

    const trend = (input.trend ?? []).slice(-12).map((item) => ({
      period: item.period,
      ...(item.frActual === null ? {} : { fr_actual: item.frActual }),
    }))
    const flags = input.flags ?? []
    return {
      schema_version: "1.0",
      layer: input.layer,
      scope: input.scope,
      figures,
      lever_attribution: input.snapshot.attribution ?? {},
      context: {
        trend,
        top_flags: summarizeFlags(flags),
        shortfall_reasons: [...new Set(input.shortfallReasons ?? [])].slice(0, 10),
        data_quality: {
          coverage: input.snapshot.provenance.coverage ?? null,
          open_exceptions: input.snapshot.provenance.openExceptions ?? null,
          provisional: input.snapshot.provenance.provisional ?? null,
        },
        ...input.extraContext,
      },
      domain_rules: {
        levers: {
          productivity_up: "FR turun — mencerminkan kinerja contractor",
          population_up: "FR naik — mencerminkan kinerja infrastructure",
          fuel_consumption_up: "FR naik — mencerminkan kondisi dan usia equipment",
        },
      },
    }
  }
}
