import { calculationInputsHash, ENGINE_VERSION } from "@/calculation/calculation-engine"

export type ForecastMethod = "moving_average" | "linear_regression" | "holt_winters"

export interface DailySeriesPoint {
  date: string
  value: number
}

export interface ForecastPoint {
  t: string
  yhat: number
  lower: number
  upper: number
}

export interface ForecastResult {
  method: string
  params: Record<string, unknown>
  fitFrom: string
  fitTo: string
  points: ForecastPoint[]
  quality: { mape: number; rmse: number }
  provenance?: {
    artifactKind?: string
    artifactHash?: string
    modelVersion?: string
    trainingSource?: string
    findings?: string[]
  }
}

interface Model {
  method: ForecastMethod
  params: Record<string, number>
  predict: (index: number) => number
}

function mean(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
}

function rmse(actual: number[], predicted: number[]): number {
  return Math.sqrt(mean(actual.map((value, index) => (value - (predicted[index] ?? 0)) ** 2)))
}

function mape(actual: number[], predicted: number[]): number {
  const pairs = actual
    .map((value, index) => ({ actual: value, predicted: predicted[index] ?? 0 }))
    .filter(({ actual }) => actual !== 0)
  return pairs.length === 0
    ? 0
    : mean(pairs.map(({ actual, predicted }) => Math.abs((actual - predicted) / actual) * 100))
}

function movingAverage(values: number[], window: number): Model {
  const size = Math.max(1, Math.min(window, values.length))
  const level = mean(values.slice(-size))
  return {
    method: "moving_average",
    params: { window: size },
    predict: () => level,
  }
}

function linearRegression(values: number[]): Model {
  const xMean = (values.length - 1) / 2
  const yMean = mean(values)
  const numerator = values.reduce((sum, value, index) => sum + (index - xMean) * (value - yMean), 0)
  const denominator = values.reduce((sum, _, index) => sum + (index - xMean) ** 2, 0)
  const slope = denominator === 0 ? 0 : numerator / denominator
  const intercept = yMean - slope * xMean
  return {
    method: "linear_regression",
    params: { intercept, slope },
    predict: (index) => intercept + slope * index,
  }
}

function holtWinters(values: number[], period = 7): Model {
  const seasonLength = Math.max(2, Math.min(period, Math.max(2, Math.floor(values.length / 2))))
  const season = Array.from({ length: seasonLength }, (_, index) => {
    const bucket = values.filter((_, valueIndex) => valueIndex % seasonLength === index)
    return mean(bucket) - mean(values)
  })
  const first = values[0] ?? 0
  const last = values.at(-1) ?? first
  const trend = values.length > 1 ? (last - first) / (values.length - 1) : 0
  const level = mean(values.slice(-seasonLength))
  return {
    method: "holt_winters",
    params: { alpha: 0.3, beta: 0.1, gamma: 0.2, seasonality: seasonLength },
    predict: (index) =>
      level + trend * (index - values.length + 1) + (season[index % seasonLength] ?? 0),
  }
}

function modelFor(method: ForecastMethod, values: number[]): Model {
  if (method === "moving_average") return movingAverage(values, 7)
  if (method === "linear_regression") return linearRegression(values)
  return holtWinters(values)
}

function dateAfter(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function fitForecast(series: DailySeriesPoint[], horizonDays: number): ForecastResult {
  if (series.length < 14) {
    const error = new Error("At least 14 daily observations are required")
    error.name = "INSUFFICIENT_HISTORY"
    throw error
  }
  const values = series.map(({ value }) => value)
  const holdoutSize = Math.max(1, Math.ceil(values.length * 0.2))
  const training = values.slice(0, -holdoutSize)
  const holdout = values.slice(-holdoutSize)
  const candidates: ForecastMethod[] =
    values.length < 28
      ? ["moving_average"]
      : ["moving_average", "linear_regression", "holt_winters"]
  const scored = candidates.map((method) => {
    const model = modelFor(method, training)
    const predictions = holdout.map((_, index) => model.predict(training.length + index))
    return { method, model, mape: mape(holdout, predictions), rmse: rmse(holdout, predictions) }
  })
  scored.sort((left, right) => left.mape - right.mape || left.method.localeCompare(right.method))
  const selected = scored[0]
  if (selected === undefined) throw new Error("No forecast method was available")
  const finalModel = modelFor(selected.method, values)
  const residuals = holdout.map(
    (value, index) => value - (selected.model.predict(training.length + index) ?? 0)
  )
  const residualMean = mean(residuals)
  const sigma = Math.sqrt(mean(residuals.map((value) => (value - residualMean) ** 2)))
  const interval = 1.96 * sigma
  const points = Array.from({ length: horizonDays }, (_, index) => {
    const yhat = Math.max(0, finalModel.predict(values.length + index))
    return {
      t: dateAfter(series.at(-1)?.date ?? series[0]?.date ?? "1970-01-01", index + 1),
      yhat,
      lower: Math.max(0, yhat - interval),
      upper: yhat + interval,
    }
  })
  return {
    fitFrom: series[0]?.date ?? "",
    fitTo: series.at(-1)?.date ?? "",
    method: selected.method,
    params: finalModel.params,
    points,
    quality: { mape: selected.mape, rmse: selected.rmse },
  }
}

export function forecastInputsHash(
  series: DailySeriesPoint[],
  contractorId: string | undefined,
  activity: string | undefined,
  horizonDays: number,
  method = "classic",
  modelVersion?: string,
  artifactHash?: string
): string {
  return calculationInputsHash({
    activity,
    contractorId,
    engineVersion: ENGINE_VERSION,
    horizonDays,
    metric: "fuel_liters",
    modelVersion,
    artifactHash,
    method,
    series,
  })
}

export function convertForecast(
  forecast: ForecastResult,
  metric: "fuel_liters" | "emission_kg" | "cost_idr",
  factor: number | null
): ForecastResult {
  if (metric === "fuel_liters") return forecast
  if (factor === null) return { ...forecast, points: [] }
  return {
    ...forecast,
    points: forecast.points.map((point) => ({
      t: point.t,
      yhat: point.yhat * factor,
      lower: point.lower * factor,
      upper: point.upper * factor,
    })),
    quality: { mape: forecast.quality.mape, rmse: forecast.quality.rmse * factor },
    params: { ...forecast.params, conversionFactor: factor },
  }
}
