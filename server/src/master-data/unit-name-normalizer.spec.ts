import { normalizeUnitName } from "./unit-name-normalizer"

describe("normalizeUnitName", () => {
  it.each([
    ["FM9 ", "FM9"],
    ["RF-85MW", "RF85MW"],
    ["D155A-6R", "D155A6R"],
    ["d85ess-2", "D85ESS2"],
    ["PUMP, MULTIFLO, MF420EXHV, CAT C27", "MF420EXHV"],
    ["DREDGER 12/1", "DREDGER121"],
  ])("normalizes %s to %s", (raw, expected) => {
    expect(normalizeUnitName(raw)).toBe(expected)
  })

  it("is deterministic for unicode compatibility and repeated whitespace", () => {
    expect(normalizeUnitName("  ＭＦ４２０ＥＸＨＶ  ")).toBe("MF420EXHV")
    expect(normalizeUnitName("HD   785-7")).toBe("HD7857")
  })
})
