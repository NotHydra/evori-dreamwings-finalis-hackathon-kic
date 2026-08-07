import { isAutoMap, rankCandidates, scoreMatch } from "./unit-matcher"

describe("unit matcher", () => {
  it("[A13] keeps digit sequence identity ahead of a superficial letter match", () => {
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

  it("[A5] does not auto-map a truncation into a confident match", () => {
    const score = scoreMatch("DREDGER1210", "DREDGER121")
    expect(score).toBeLessThan(0.95)
    expect(
      isAutoMap([
        { activity: "dewatering", code: "DREDGER 12/1", id: "dredger", reason: "", score },
      ])
    ).toBe(false)
  })

  it("[A6] does not include inactive candidates", () => {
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

  it("[A7] retains ranked candidates when a normalized name is ambiguous", () => {
    const ranked = rankCandidates("MF420E", [
      {
        activity: "supporting",
        code: "MF420EX",
        id: "mf420ex",
        isActive: true,
        normalizedName: "MF420EX",
      },
      {
        activity: "supporting",
        code: "MF-420E",
        id: "mf-420e",
        isActive: true,
        normalizedName: "MF420E",
      },
      {
        activity: "supporting",
        code: "MF420EXHV",
        id: "mf420exhv",
        isActive: true,
        normalizedName: "MF420EXHV",
      },
    ])

    expect(ranked).toHaveLength(3)
    expect(ranked.map(({ code }) => code)).toEqual(["MF-420E", "MF420EX", "MF420EXHV"])
  })

  it("[A12] filters cross-activity candidates before auto-mapping", () => {
    const ranked = rankCandidates(
      "PUMP970",
      [
        {
          activity: "hauling",
          code: "PUMP970",
          id: "hauling-pump",
          isActive: true,
          normalizedName: "PUMP970",
        },
        {
          activity: "dewatering",
          code: "PUMP970A",
          id: "dewatering-pump",
          isActive: true,
          normalizedName: "PUMP970A",
        },
      ],
      "dewatering"
    )

    expect(ranked.map(({ activity }) => activity)).toEqual(["dewatering"])
    expect(isAutoMap(ranked)).toBe(false)
  })
})
