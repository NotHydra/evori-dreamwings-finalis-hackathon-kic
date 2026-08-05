import { equipmentSeedData, referenceFuelSeedData } from "./seed-data"

describe("generated seed source data", () => {
  it("preserves all sequential fuel-reference source entries and conflicts", () => {
    expect(referenceFuelSeedData.rows).toHaveLength(524)
    expect(referenceFuelSeedData.rows.map(({ sourceRowNumber }) => sourceRowNumber)).toEqual(
      Array.from({ length: 524 }, (_, index) => index + 1)
    )
    expect(
      referenceFuelSeedData.rows.filter(({ otherMidLitersPerHour }) => {
        return otherMidLitersPerHour.length > 0
      })
    ).toHaveLength(131)
  })

  it("preserves the equipment source rows before canonical deduplication", () => {
    expect(equipmentSeedData.rows).toHaveLength(51)
    expect(new Set(equipmentSeedData.rows.map(({ normalizedName }) => normalizedName)).size).toBe(
      47
    )
  })

  it("retains source spelling instead of silently normalizing the audit value", () => {
    expect(referenceFuelSeedData.rows[0]?.sourceCode).toBe(" FM440,33T")
    expect(equipmentSeedData.rows.find(({ sourceRowNumber }) => sourceRowNumber === 32)?.code).toBe(
      "FM9 "
    )
  })
})
