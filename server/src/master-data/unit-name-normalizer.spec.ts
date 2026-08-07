import { normalizeUnitName } from "./unit-name-normalizer"

describe("normalizeUnitName", () => {
  it("[A2] trims a trailing space from FM9", () => {
    expect(normalizeUnitName("FM9 ")).toBe("FM9")
  })

  it("[A3] normalizes D85ESS2 case-insensitively", () => {
    expect(normalizeUnitName("d85ess2")).toBe("D85ESS2")
  })

  it("[A4] collapses both documented spelling variants to one identity", () => {
    expect(normalizeUnitName("D155A-6R")).toBe("D155A6R")
    expect(normalizeUnitName("D85ESS-2")).toBe("D85ESS2")
  })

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
