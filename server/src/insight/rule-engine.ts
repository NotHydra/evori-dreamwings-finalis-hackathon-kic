import type { InsightFlag, RuleRecordInput } from "./insight.types"

const PRODUCTIVITY_TOLERANCE = 0.05
const QUANTITY_SPIKE_TOLERANCE = 0.2

function flag(
  code: InsightFlag["code"],
  severity: InsightFlag["severity"],
  message: string,
  paths: RuleRecordInput["paths"]
): InsightFlag {
  return { code, message, severity, path: paths?.[code] }
}

export function evaluateRuleFlags(input: RuleRecordInput): InsightFlag[] {
  const flags: InsightFlag[] = []
  const hours = input.operatingHours ?? null
  const fuelRate =
    hours !== null && hours > 0 && input.fuelLiters !== null && input.fuelLiters !== undefined
      ? input.fuelLiters / hours
      : null

  if (
    fuelRate !== null &&
    input.fuelHighLPerHr !== null &&
    input.fuelHighLPerHr !== undefined &&
    fuelRate > input.fuelHighLPerHr
  ) {
    flags.push(
      flag(
        "FC_ABOVE_HIGH",
        "critical",
        "Implied fuel consumption is above the SPO High range",
        input.paths
      )
    )
  } else if (
    fuelRate !== null &&
    input.fuelLowLPerHr !== null &&
    input.fuelLowLPerHr !== undefined &&
    fuelRate < input.fuelLowLPerHr
  ) {
    flags.push(
      flag(
        "FC_BELOW_LOW",
        "warning",
        "Implied fuel consumption is below the SPO Low range",
        input.paths
      )
    )
  }

  const productivity =
    hours !== null && hours > 0 && input.productionBcm !== null && input.productionBcm !== undefined
      ? input.productionBcm / hours
      : null
  if (
    productivity !== null &&
    input.productivityBaseline !== null &&
    input.productivityBaseline !== undefined &&
    productivity < input.productivityBaseline * (1 - PRODUCTIVITY_TOLERANCE)
  ) {
    flags.push(
      flag(
        "PRODUCTIVITY_BELOW_BASELINE",
        "warning",
        "Productivity is below the baseline",
        input.paths
      )
    )
  }

  if (
    input.qtyUnits !== null &&
    input.qtyUnits !== undefined &&
    input.trailingQtyMedian !== null &&
    input.trailingQtyMedian !== undefined &&
    input.trailingQtyMedian > 0 &&
    Math.abs(input.qtyUnits - input.trailingQtyMedian) / input.trailingQtyMedian >
      QUANTITY_SPIKE_TOLERANCE
  ) {
    flags.push(
      flag("QTY_SPIKE", "warning", "Unit population deviates from the trailing median", input.paths)
    )
  }

  if (input.unresolvedUnit === true) {
    flags.push(
      flag("UNRESOLVED_UNIT", "critical", "The unit row requires alias review", input.paths)
    )
  }

  if (
    input.productionBcm !== null &&
    input.productionBcm !== undefined &&
    input.productionBaseline !== null &&
    input.productionBaseline !== undefined &&
    input.productionBcm < input.productionBaseline &&
    (input.shortfallReason === null ||
      input.shortfallReason === undefined ||
      input.shortfallReason.trim() === "")
  ) {
    flags.push(
      flag(
        "SHORTFALL_UNEXPLAINED",
        "warning",
        "Below-baseline production has no shortfall reason",
        input.paths
      )
    )
  }

  if (
    input.expectedBatches !== null &&
    input.expectedBatches !== undefined &&
    input.presentBatches !== null &&
    input.presentBatches !== undefined &&
    input.presentBatches < input.expectedBatches
  ) {
    flags.push(
      flag("COVERAGE_GAP", "critical", "Expected batch coverage is incomplete", input.paths)
    )
  }

  return flags
}

export function summarizeFlags(flags: InsightFlag[]): Array<Record<string, unknown>> {
  const counts = new Map<string, number>()
  for (const item of flags) counts.set(item.code, (counts.get(item.code) ?? 0) + 1)
  return [...counts.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(0, 10)
    .map(([code, count]) => ({ code, count }))
}
