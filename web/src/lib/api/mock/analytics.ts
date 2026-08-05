import { addDays, toBusinessDate } from "@/lib/period"

import type {
  ClaimReport,
  Forecast,
  GapSolver,
  Insight,
  LeverAttribution,
  Notification,
  UnitTypeBreakdownItem,
} from "../types"
import {
  ACTUAL_FR_TOTAL,
  BASELINE_FR_TOTAL,
  DEMO_TODAY,
  EMISSION_FACTOR_KG_PER_LITER,
  FUEL_PRICE_IDR_PER_LITER,
  haulerProductivity,
} from "./constants"
import {
  buildTrend,
  contractorRanks,
  PERIOD_PLAN_BCM,
  PERIOD_PRODUCTION_BCM,
  rankFor,
} from "./figures"
import { createRandom, jitter } from "./prng"
import { fuelRanges, plannedQty, productivityFor, unitTypes } from "./reference"

const today = new Date(`${DEMO_TODAY}T00:00:00`)

/**
 * Chain decomposition in the fixed order population then fuel rate then productivity. The last
 * term is the remainder, so the three sum exactly to the deviation rather than approximately.
 */
export function leverAttribution(contractorId?: string | null): LeverAttribution {
  const rank = contractorId ? rankFor(contractorId) : null
  const actual = rank?.frActual ?? ACTUAL_FR_TOTAL
  const baseline = rank?.frBaseline ?? BASELINE_FR_TOTAL
  const total = actual - baseline

  const population = total * 0.344
  const fuelRate = total * 0.182
  const productivity = total - population - fuelRate

  return {
    method: "chain_decomposition",
    order: ["population", "fuel_rate", "productivity"],
    population: { value: population, meaning: "kinerja infrastruktur" },
    fuelRate: { value: fuelRate, meaning: "kondisi dan usia alat" },
    productivity: { value: productivity, meaning: "kinerja kontraktor" },
    total,
  }
}

const OUTLIERS: Record<string, number> = { HD7857: 1.28, GD825A2: 1.19, EWP420: 0.72 }

export function unitTypeBreakdown(activity?: string | null): UnitTypeBreakdownItem[] {
  const random = createRandom(4242)
  const rangeByUnit = new Map(fuelRanges.map((range) => [range.unitTypeId, range]))

  return unitTypes
    .filter((unit) => !activity || unit.activity === activity)
    .map((unit) => {
      const range = rangeByUnit.get(unit.id)
      const qty = plannedQty(unit.code)
      const hours = qty * 24 * 31 * 0.48 * jitter(random, 0.1)
      const midRate = range?.midLPerHr ?? null
      const impliedRate =
        midRate === null ? null : midRate * (OUTLIERS[unit.code] ?? jitter(random, 0.08))
      const fuelLiters = impliedRate === null ? 0 : impliedRate * hours
      const productivity = productivityFor(unit.code)
      const production =
        unit.activity === "loading" && productivity
          ? productivity * hours
          : unit.activity === "hauling"
            ? (haulerProductivity(3.9) ?? 0) * hours * 0.92
            : 0

      const flag =
        impliedRate === null || !range
          ? null
          : impliedRate > range.highLPerHr
            ? ("FC_ABOVE_HIGH" as const)
            : impliedRate < range.lowLPerHr
              ? ("FC_BELOW_LOW" as const)
              : null

      return {
        unitTypeId: unit.id,
        code: unit.code,
        activity: unit.activity,
        qtyUnits: qty,
        operatingHours: hours,
        fuelLiters,
        productionBcm: production,
        impliedLPerHr: impliedRate,
        spoLowLPerHr: range?.lowLPerHr ?? null,
        spoMidLPerHr: range?.midLPerHr ?? null,
        spoHighLPerHr: range?.highLPerHr ?? null,
        flag,
      }
    })
}

export function buildForecast(
  metric: "fuel_liters" | "emission_kg" | "cost_idr",
  contractorId?: string | null,
  horizonDays = 30
): Forecast {
  const trend = buildTrend(contractorId)
  const convert =
    metric === "emission_kg"
      ? (liters: number) => liters * EMISSION_FACTOR_KG_PER_LITER
      : metric === "cost_idr"
        ? (liters: number) => liters * FUEL_PRICE_IDR_PER_LITER
        : (liters: number) => liters

  const history = trend.map((point) => ({
    t: point.t,
    value: convert(point.fuelLiters ?? 0),
  }))

  // Ordinary least squares on the time index; the same line the server would fit.
  const n = history.length
  const meanX = (n - 1) / 2
  const meanY = history.reduce((sum, p) => sum + p.value, 0) / n
  let covariance = 0
  let variance = 0
  history.forEach((point, index) => {
    covariance += (index - meanX) * (point.value - meanY)
    variance += (index - meanX) ** 2
  })
  const slope = covariance / variance
  const intercept = meanY - slope * meanX

  const residuals = history.map((point, index) => point.value - (intercept + slope * index))
  const sigma = Math.sqrt(residuals.reduce((sum, r) => sum + r * r, 0) / n)
  const mape =
    (history.reduce(
      (sum, point, index) =>
        sum + Math.abs(point.value - (intercept + slope * index)) / Math.max(point.value, 1),
      0
    ) /
      n) *
    100

  const points = Array.from({ length: horizonDays }, (_, offset) => {
    const index = n + offset
    const yhat = intercept + slope * index
    return {
      t: toBusinessDate(addDays(today, offset + 1)),
      yhat,
      lower: yhat - 1.96 * sigma,
      upper: yhat + 1.96 * sigma,
    }
  })

  return {
    metric,
    method: "linear_regression",
    params: { basis: "ordinary_least_squares", pointsFitted: n },
    quality: { mape, rmse: sigma },
    fitFrom: history[0].t,
    fitTo: history[n - 1].t,
    history,
    points,
  }
}

const GAP_DISTANCE_KM = 4.6
const GAP_HAUL_UNITS = 415
const UA_EFFECTIVE = 0.53

export function buildGapSolver(contractorId?: string | null): GapSolver {
  const rank = contractorId ? rankFor(contractorId) : null
  const share = rank ? (rank.productionBcm ?? 0) / PERIOD_PRODUCTION_BCM : 1
  const targetBcm = PERIOD_PLAN_BCM * share
  const actualToDateBcm = PERIOD_PRODUCTION_BCM * share
  const gapBcm = targetBcm - actualToDateBcm
  const elapsedHours = 31 * 24
  const remainingHours = 24 * 24
  const currentRate = actualToDateBcm / elapsedHours
  const requiredRate = gapBcm / remainingHours

  const gap = {
    targetBcm,
    actualToDateBcm,
    gapBcm,
    elapsedHours,
    remainingHours,
    currentRateBcmPerHr: currentRate,
    requiredRateBcmPerHr: requiredRate,
    onTrack: gapBcm <= 0,
  }

  if (gap.onTrack) return { gap, options: [] }

  const currentProductivity = haulerProductivity(GAP_DISTANCE_KM) ?? 0
  const unitsNeeded = Math.ceil(gapBcm / (currentProductivity * remainingHours * UA_EFFECTIVE))

  // Solve the cycle-time model backwards for the distance that closes the gap.
  let solvedDistance = GAP_DISTANCE_KM
  for (let d = GAP_DISTANCE_KM; d > 0.5; d -= 0.05) {
    const productivity = haulerProductivity(d) ?? 0
    if (productivity * GAP_HAUL_UNITS * remainingHours * UA_EFFECTIVE >= gapBcm) {
      solvedDistance = Math.round(d * 10) / 10
      break
    }
  }
  const solvedProductivity = haulerProductivity(solvedDistance) ?? 0
  const distanceGainBcm =
    (solvedProductivity - currentProductivity) * GAP_HAUL_UNITS * remainingHours * UA_EFFECTIVE

  const targetUa = Math.min(0.85, UA_EFFECTIVE * (requiredRate / currentRate))
  const utilisationGainBcm =
    currentProductivity * GAP_HAUL_UNITS * remainingHours * (targetUa - UA_EFFECTIVE)

  const frEffect = (deltaProduction: number, addedFuel: number) => {
    const production = actualToDateBcm + deltaProduction
    const fuel = (rank?.fuelLiters ?? PERIOD_PRODUCTION_BCM * ACTUAL_FR_TOTAL) + addedFuel
    return fuel / production - (rank?.frActual ?? ACTUAL_FR_TOTAL)
  }

  const addedUnitFuel = unitsNeeded * 77 * remainingHours * UA_EFFECTIVE

  return {
    gap,
    options: [
      {
        lever: "reduce_haul_distance",
        summary: `Persingkat jarak angkut satu arah dari ${String(GAP_DISTANCE_KM)} km ke ${String(solvedDistance)} km`,
        formula:
          "p(d) = 42 / (0.055 + (0.02 + (d-0.4)/25 + 0.02) + 0.008333 + (0.02 + (d-0.4)/35 + 0.02))",
        inputs: {
          current_distance_km: { value: GAP_DISTANCE_KM, unit: "km", source: "monthly_plans" },
          target_distance_km: { value: solvedDistance, unit: "km", source: "derived" },
          haul_units: { value: GAP_HAUL_UNITS, unit: "unit", source: "monthly_plan_units" },
          remaining_hours: { value: remainingHours, unit: "hr", source: "derived from period" },
          ua_effective: { value: UA_EFFECTIVE, unit: "", source: "spo_availability" },
        },
        assumptions: [
          "Ukuran armada tidak berubah",
          "Konstanta cycle time mengikuti SPO",
          "Sisa jam mengasumsikan dua shift per hari pada PA saat ini",
        ],
        impact: {
          productionBcm: distanceGainBcm,
          frLPerBcm: frEffect(distanceGainBcm, 0),
          costIdr: frEffect(distanceGainBcm, 0) * actualToDateBcm * FUEL_PRICE_IDR_PER_LITER,
          emissionKgCo2e:
            frEffect(distanceGainBcm, 0) * actualToDateBcm * EMISSION_FACTOR_KG_PER_LITER,
        },
        sideEffects: [
          "Memerlukan pemindahan disposal aktif; keputusan ada di perencanaan tambang, bukan kontraktor",
        ],
        confidence: "medium",
      },
      {
        lever: "add_haul_units",
        summary: `Tambah ${String(unitsNeeded)} unit HD785 untuk sisa periode`,
        formula: "N = ceil(gap / (p(d) x remaining_hours x UA_eff))",
        inputs: {
          gap_bcm: { value: Math.round(gapBcm), unit: "BCM", source: "derived" },
          productivity_bcm_per_hr: {
            value: Math.round(currentProductivity * 100) / 100,
            unit: "BCM/hr",
            source: "cycle-time model",
          },
          remaining_hours: { value: remainingHours, unit: "hr", source: "derived from period" },
          ua_effective: { value: UA_EFFECTIVE, unit: "", source: "spo_availability" },
        },
        assumptions: [
          "Unit tambahan berjalan pada produktivitas SPO sejak hari pertama",
          "Excavator pemuat sanggup melayani armada yang lebih besar",
        ],
        impact: {
          productionBcm: gapBcm,
          frLPerBcm: frEffect(gapBcm, addedUnitFuel),
          costIdr: addedUnitFuel * FUEL_PRICE_IDR_PER_LITER,
          emissionKgCo2e: addedUnitFuel * EMISSION_FACTOR_KG_PER_LITER,
        },
        sideEffects: [
          "Populasi naik menaikkan Fuel Ratio Supporting dan Dewatering, persis pola yang jadi keluhan awal",
          "Menambah antrian di front bila jumlah excavator tetap",
        ],
        confidence: "medium",
      },
      {
        lever: "raise_utilisation",
        summary: `Naikkan UA dari ${String(UA_EFFECTIVE)} ke ${String(Math.round(targetUa * 100) / 100)} dengan menekan waktu idle`,
        formula: "UA' = UA x (required_rate / current_rate), dibatasi pada 0.85",
        inputs: {
          current_rate_bcm_per_hr: {
            value: Math.round(currentRate),
            unit: "BCM/hr",
            source: "hourly_facts",
          },
          required_rate_bcm_per_hr: {
            value: Math.round(requiredRate),
            unit: "BCM/hr",
            source: "derived",
          },
          ua_current: { value: UA_EFFECTIVE, unit: "", source: "spo_availability" },
          ua_ceiling: { value: 0.85, unit: "", source: "app_settings" },
        },
        assumptions: [
          "Waktu idle dapat ditekan tanpa menambah alat",
          "Cuaca dan kondisi jalan tetap seperti periode berjalan",
        ],
        impact: {
          productionBcm: utilisationGainBcm,
          frLPerBcm: frEffect(utilisationGainBcm, 0),
          costIdr: 0,
          emissionKgCo2e: 0,
        },
        sideEffects: ["Menaikkan UA tanpa perbaikan front berisiko menaikkan angka breakdown"],
        confidence: "low",
      },
    ],
  }
}

export function buildClaimReport(contractorId: string): ClaimReport {
  const rank = rankFor(contractorId) ?? contractorRanks[0]
  const baselineFuel = BASELINE_FR_TOTAL * (rank.productionBcm ?? 0)
  const variance = (rank.fuelLiters ?? 0) - baselineFuel
  const price = contractorId === "ctr-c" ? 12_650 : FUEL_PRICE_IDR_PER_LITER

  return {
    contractorId: rank.contractorId,
    contractorName: rank.contractorName,
    periodStart: "2026-07-01",
    periodEnd: "2026-07-31",
    productionBcm: rank.productionBcm,
    fuelClaimedLiters: rank.fuelLiters,
    fuelBaselineLiters: baselineFuel,
    varianceLiters: variance,
    variancePct: (variance / baselineFuel) * 100,
    varianceIdr: variance * price,
    attribution: leverAttribution(contractorId),
    dataQuality: {
      batchCoveragePct: contractorId === "ctr-c" ? 94.6 : 99.2,
      openExceptions: rank.openExceptions,
      fcAboveHighCount: contractorId === "ctr-a" ? 42 : 6,
    },
  }
}

export function buildInsight(layer: "batch" | "period" | "record", scopeRef: string): Insight {
  return {
    id: `ins-${scopeRef}`,
    layer,
    source: "cached",
    headline: "Fuel Ratio total 17.0% di atas baseline, didominasi faktor produktivitas",
    diagnosis:
      "Deviasi terbesar berasal dari produktivitas hauling yang tertinggal dari baseline SPO, " +
      "diperkuat jarak angkut aktual yang lebih panjang dari rencana bulanan. Populasi supporting " +
      "dan dewatering juga menekan Fuel Ratio ke atas karena keduanya membagi fuel tahunan ke " +
      "target produksi yang sama, sehingga penambahan unit langsung menaikkan angka.",
    primaryLever: "productivity",
    findings: [
      {
        observation: "Jarak angkut aktual 4.6 km versus rencana 3.9 km",
        lever: "population",
        severity: "warning",
        cites: ["context.haul_distance_km"],
      },
      {
        observation: "42 record HD7857 dengan konsumsi di atas rentang High",
        lever: "fuel_rate",
        severity: "warning",
        cites: ["context.top_flags"],
      },
      {
        observation: "Dewatering menyumbang porsi Fuel Ratio tanpa menghasilkan BCM sama sekali",
        lever: "population",
        severity: "info",
        cites: ["figures.fr_actual"],
      },
    ],
    recommendedChecks: [
      "Verifikasi posisi disposal aktif terhadap rencana bulanan",
      "Tinjau record HD7857 dengan konsumsi di atas rentang High",
      "Periksa apakah populasi pompa dewatering masih sesuai kondisi curah hujan",
    ],
    confidence: "high",
    caveats: ["Dua item review masih terbuka, sehingga sebagian baris belum terhitung"],
    model: "claude-sonnet-5",
    promptVersion: "insight-v1",
    createdAt: `${DEMO_TODAY}T02:14:00Z`,
  }
}

export const notifications: Notification[] = [
  {
    id: "nt-001",
    type: "threshold_breach",
    severity: "critical",
    title: "Fuel Ratio PT Bara Mandiri Utama melewati ambang",
    body: "Deviasi terhadap baseline mencapai 22.3% pada shift 1 hari ini.",
    entityType: "contractor",
    entityId: "ctr-a",
    readAt: null,
    createdAt: `${DEMO_TODAY}T18:20:00Z`,
  },
  {
    id: "nt-002",
    type: "new_exception",
    severity: "warning",
    title: "7 baris dikarantina pada batch KTR-A shift 1",
    body: "Dua nama unit belum terpetakan dan menunggu keputusan admin.",
    entityType: "batch",
    entityId: "bt-001",
    readAt: null,
    createdAt: `${DEMO_TODAY}T18:14:31Z`,
  },
  {
    id: "nt-003",
    type: "coverage_gap",
    severity: "warning",
    title: "Shift 2 PT Karya Bumi Sejahtera belum masuk",
    body: "Tidak ada batch untuk 3 Agustus 2026 shift 2.",
    entityType: "contractor",
    entityId: "ctr-c",
    readAt: null,
    createdAt: "2026-08-04T06:00:00Z",
  },
  {
    id: "nt-004",
    type: "batch_complete",
    severity: "info",
    title: "Batch KTR-B shift 1 selesai diproses",
    body: "264 baris diterima tanpa exception.",
    entityType: "batch",
    entityId: "bt-002",
    readAt: `${DEMO_TODAY}T18:30:00Z`,
    createdAt: `${DEMO_TODAY}T18:16:02Z`,
  },
]
