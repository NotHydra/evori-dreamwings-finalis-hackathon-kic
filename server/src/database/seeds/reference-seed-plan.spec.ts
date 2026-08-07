import { FuelReferenceResolutionStatus } from "../entities/fuel-reference-entry.entity"
import { buildReferenceSeedPlan } from "./reference-seed-plan"

describe("reference seed plan", () => {
  const plan = buildReferenceSeedPlan()

  it("[A1-A4,A13,C18-C20] deduplicates operational equipment without losing source variants", () => {
    expect(plan.canonicalUnits).toHaveLength(47)
    expect(plan.aliases).toHaveLength(13)
    expect(plan.aliases).toContainEqual({
      canonicalCode: "FM9",
      rawName: "FM9 ",
      normalizedName: "FM9",
    })
  })

  it("[A2-A4,C17] maps only exact normalized reference identities", () => {
    expect(plan.fuelReferenceEntries).toHaveLength(524)
    expect(
      plan.fuelReferenceEntries.filter(({ resolutionStatus }) => {
        return resolutionStatus === FuelReferenceResolutionStatus.Mapped
      })
    ).toHaveLength(31)
    expect(plan.spoFuelRanges).toHaveLength(27)
  })

  it("[A5,C21] routes the dredger truncation to review instead of guessing", () => {
    expect(
      plan.fuelReferenceEntries.find(({ sourceCode }) => sourceCode === "DREDGER 12/10")
    ).toMatchObject({
      canonicalCode: null,
      resolutionStatus: FuelReferenceResolutionStatus.NeedsReview,
    })
  })

  it("[B19] retains invalid source ranges for review without generating an SPO", () => {
    const invalidEntries = plan.fuelReferenceEntries.filter(({ sourceRowNumber }) => {
      return [413, 416, 417, 418].includes(sourceRowNumber)
    })
    expect(invalidEntries).toHaveLength(4)
    expect(
      invalidEntries.every(({ resolutionStatus }) => {
        return resolutionStatus === FuelReferenceResolutionStatus.NeedsReview
      })
    ).toBe(true)
  })

  it("prefers an exact canonical source spelling when aliases disagree", () => {
    const range = plan.spoFuelRanges.find(({ canonicalCode }) => canonicalCode === "GD825A2")
    expect(range?.midLitersPerHour).toBe("29")
    expect(range?.sourceNote).toContain("conflicting mid values: 27, 31")
  })

  it("seeds productivity for loaders only", () => {
    expect(plan.spoProductivities).toHaveLength(7)
    expect(plan.spoProductivities.map(({ canonicalCode }) => canonicalCode)).not.toContain("HD7857")
  })
})
