import type { SolutionOption } from "@/lib/api"

/**
 * An option is only shown when it carries formula, inputs, assumptions and confidence.
 * Without those it cannot be audited, and an unauditable recommendation is worse than none.
 */
export function isDisplayable(option: SolutionOption): boolean {
  return (
    option.formula.trim() !== "" &&
    Object.keys(option.inputs).length > 0 &&
    option.assumptions.length > 0 &&
    Boolean(option.confidence)
  )
}
