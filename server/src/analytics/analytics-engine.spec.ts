import { convertForecast, fitForecast, forecastInputsHash } from "./analytics-engine"

function series(size: number): Array<{ date: string; value: number }> {
  return Array.from({ length: size }, (_, index) => ({
    date: new Date(Date.UTC(2026, 0, index + 1)).toISOString().slice(0, 10),
    value: 100 + index * 2 + (index % 7) * 3,
  }))
}

describe("analytics engine", () => {
  it("[C32] rejects a history shorter than fourteen daily points", () => {
    expect(() => fitForecast(series(13), 30)).toThrow("At least 14 daily observations")
  })

  it("[C33] selects a deterministic method and returns bounded forecast points", () => {
    const result = fitForecast(series(60), 14)

    expect(["moving_average", "linear_regression", "holt_winters"]).toContain(result.method)
    expect(result.quality.mape).toBeGreaterThanOrEqual(0)
    expect(result.points).toHaveLength(14)
    expect(
      result.points.every((point) => point.lower <= point.yhat && point.yhat <= point.upper)
    ).toBe(true)
  })

  it("[C34] converts fuel forecast points without changing the source forecast", () => {
    const result = fitForecast(series(28), 2)
    const converted = convertForecast(result, "emission_kg", 2.68)

    expect(converted.points[0]?.yhat).toBeCloseTo((result.points[0]?.yhat ?? 0) * 2.68, 10)
    expect(converted.points[0]?.lower).toBeCloseTo((result.points[0]?.lower ?? 0) * 2.68, 10)
    expect(result.points[0]?.yhat).not.toBe(converted.points[0]?.yhat)
  })

  it("[C29] hashes the full series and scope deterministically", () => {
    const input = series(14)
    expect(forecastInputsHash(input, "contractor", undefined, 30)).toBe(
      forecastInputsHash(input, "contractor", undefined, 30)
    )
    expect(forecastInputsHash(input, "contractor", undefined, 30)).not.toBe(
      forecastInputsHash(input, "contractor", undefined, 31)
    )
  })
})
