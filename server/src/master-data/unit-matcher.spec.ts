import { isAutoMap, rankCandidates, scoreMatch } from "./unit-matcher"

describe("unit matcher", () => {
  it("keeps digit sequence identity ahead of a superficial letter match", () => {
    const ranked = rankCandidates("MFV290", [
      {
        activity: "supporting",
        code: "MFV290C",
        id: "mfv",
        isActive: true,
        normalizedName: "MFV290C",
      },
      {
        activity: "dewatering",
        code: "MF420EXHV",
        id: "mf420",
        isActive: true,
        normalizedName: "MF420EXHV",
      },
    ])

    expect(ranked[0]?.code).toBe("MFV290C")
    expect(ranked[0]?.score).toBeGreaterThan(ranked[1]?.score ?? 0)
  })

  it("does not auto-map a truncation into a confident match", () => {
    const score = scoreMatch("DREDGER1210", "DREDGER121")
    expect(score).toBeLessThan(0.95)
    expect(
      isAutoMap([
        { activity: "dewatering", code: "DREDGER 12/1", id: "dredger", reason: "", score },
      ])
    ).toBe(false)
  })

  it("does not include inactive candidates", () => {
    expect(
      rankCandidates("HD7857", [
        {
          activity: "hauling",
          code: "HD785-7",
          id: "inactive",
          isActive: false,
          normalizedName: "HD7857",
        },
      ])
    ).toEqual([])
  })
})
