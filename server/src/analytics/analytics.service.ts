import { Injectable, UnprocessableEntityException } from "@nestjs/common"
import type { DataSource } from "typeorm"

import type { MeasuredSeriesRow } from "@/calculation/calculation.service"
import { CalculationService } from "@/calculation/calculation.service"
import type { BaselineOverrides } from "@/calculation/calculation.types"
import { ENGINE_VERSION, haulerProductivity } from "@/calculation/calculation-engine"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { Activity, PeriodType, ScopeType } from "@/database/entities/database.enums"
import { InferenceClient } from "@/inference/inference.client"

import {
  convertForecast,
  type DailySeriesPoint,
  fitForecast,
  forecastInputsHash,
  type ForecastResult,
} from "./analytics-engine"
import { AnalyticsMetric, ForecastQueryMethod } from "./dto/analytics-query.dto"
import type { SimulationInputDto } from "./dto/simulation-input.dto"

interface ScopeQuery {
  contractorId?: string
  activity?: Activity
  periodType?: PeriodType
  from?: string
  to?: string
}

interface FuelRow {
  date: string
  contractor_id: string
  activity: Activity
  fuel_liters: string
  production_bcm: string | null
}

interface PriceRow {
  price_idr_per_liter: string
  effective_from: string
  source_note: string | null
}

interface SettingRow {
  value: unknown
  source_note: string | null
  effective_from: string
}

interface ContractorRow {
  id: string
  code: string
  name: string
}

interface PlanMetricRow {
  haul_distance_km: string
  monthly_target: string
  unit_type_id: string
  planned_qty: number
  activity: Activity
  pa: string | null
  ua: string | null
}

export interface AnalyticalProvenance {
  engineVersion: string
  spoVersionIds: string[]
  monthlyPlanIds: string[]
  targetIds: string[]
  denominator: number | null
  coverage: unknown
  openExceptions: number
  provisional: boolean
}

function dateShift(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00.000Z`)
  shifted.setUTCDate(shifted.getUTCDate() + days)
  return shifted.toISOString().slice(0, 10)
}

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function defaultRange(query: { from?: string; to?: string }): { from: string; to: string } {
  const to = query.to ?? today()
  return { from: query.from ?? dateShift(to, -29), to }
}

function scopeType(contractorId?: string, activity?: Activity): ScopeType {
  if (contractorId !== undefined && activity !== undefined) return ScopeType.ContractorActivity
  if (contractorId !== undefined) return ScopeType.Contractor
  if (activity !== undefined) return ScopeType.Activity
  return ScopeType.Global
}

function sum(values: Array<number | null>): number | null {
  return values.length > 0 && values.every((value) => value !== null)
    ? values.reduce((total, value) => total + (value ?? 0), 0)
    : null
}

function asErrorDetails(error: unknown): { code: string; message: string } {
  if (error instanceof Error && error.name === "INSUFFICIENT_HISTORY") {
    return { code: "INSUFFICIENT_HISTORY", message: error.message }
  }
  throw error
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly calculation: CalculationService,
    private readonly inference: InferenceClient
  ) {}

  async emission(query: ScopeQuery) {
    const range = defaultRange(query)
    const dataSource = await this.connection.getDataSource()
    const rows = await this.fuelRows({ ...query, ...range })
    const items = await Promise.all(
      rows.map(async (row) => {
        const factor = await this.setting(dataSource, "emission_factor_kg_co2e_per_liter", row.date)
        const fuelLiters = Number(row.fuel_liters)
        const productionBcm = row.production_bcm === null ? null : Number(row.production_bcm)
        return {
          date: row.date,
          fuelLiters,
          productionBcm,
          emissionKgCo2e: factor === null ? null : fuelLiters * factor.value,
          intensityKgCo2ePerBcm:
            factor === null || productionBcm === null || productionBcm <= 0
              ? null
              : (fuelLiters * factor.value) / productionBcm,
          factor,
        }
      })
    )
    const totalFuel = sum(items.map((item) => item.fuelLiters))
    const totalProduction = sum(items.map((item) => item.productionBcm))
    const totalEmission = sum(items.map((item) => item.emissionKgCo2e))
    const snapshot = await this.calculation.calculate({
      activity: query.activity,
      contractorId: query.contractorId,
      from: range.from,
      periodType: query.periodType ?? PeriodType.Day,
      to: range.to,
    })
    return {
      data: {
        from: range.from,
        to: range.to,
        items,
        total: {
          fuelLiters: totalFuel,
          productionBcm: totalProduction,
          emissionKgCo2e: totalEmission,
          intensityKgCo2ePerBcm:
            totalEmission === null || totalProduction === null || totalProduction <= 0
              ? null
              : totalEmission / totalProduction,
        },
        findings: items.some((item) => item.factor === null) ? ["EMISSION_FACTOR_MISSING"] : [],
      },
      provenance: {
        ...snapshot.provenance,
        emissionFactorEffectiveFrom: [
          ...new Set(items.map((item) => item.factor?.effectiveFrom).filter(Boolean)),
        ],
      },
    }
  }

  async cost(query: ScopeQuery) {
    const range = defaultRange(query)
    const dataSource = await this.connection.getDataSource()
    const rows = await this.fuelRows({ ...query, ...range })
    const items = await Promise.all(
      rows.map(async (row) => {
        const price = await this.price(dataSource, row.contractor_id, row.date)
        const fuelLiters = Number(row.fuel_liters)
        return {
          date: row.date,
          fuelLiters,
          productionBcm: row.production_bcm === null ? null : Number(row.production_bcm),
          costIdr: price === null ? null : fuelLiters * price.value,
          price,
        }
      })
    )
    const totalCost = sum(items.map((item) => item.costIdr))
    const snapshot = await this.calculation.calculate({
      activity: query.activity,
      contractorId: query.contractorId,
      from: range.from,
      periodType: query.periodType ?? PeriodType.Day,
      to: range.to,
    })
    return {
      data: {
        from: range.from,
        to: range.to,
        items,
        total: {
          fuelLiters: sum(items.map((item) => item.fuelLiters)),
          productionBcm: sum(items.map((item) => item.productionBcm)),
          costIdr: totalCost,
        },
        findings: items.some((item) => item.price === null) ? ["PRICE_MISSING"] : [],
      },
      provenance: {
        ...snapshot.provenance,
        priceEffectiveFrom: [
          ...new Set(items.map((item) => item.price?.effectiveFrom).filter(Boolean)),
        ],
      },
    }
  }

  async forecast(query: {
    contractorId?: string
    activity?: Activity
    periodType?: PeriodType
    metric: AnalyticsMetric
    method?: ForecastQueryMethod
    horizonDays: number
    from?: string
    to?: string
  }) {
    const range = defaultRange(query)
    const dataSource = await this.connection.getDataSource()
    const rows = await this.fuelRows({ ...query, ...range })
    const series = this.series(rows)
    let forecast: ForecastResult
    if (query.method === ForecastQueryMethod.Ml) {
      forecast = await this.cachedMlForecast(
        dataSource,
        series,
        query.contractorId,
        query.activity,
        query.horizonDays
      )
    } else {
      try {
        forecast = await this.cachedForecast(
          dataSource,
          series,
          query.contractorId,
          query.activity,
          query.horizonDays
        )
      } catch (error) {
        const details = asErrorDetails(error)
        throw new UnprocessableEntityException(details)
      }
    }
    const factor =
      query.metric === AnalyticsMetric.EmissionKg
        ? await this.setting(dataSource, "emission_factor_kg_co2e_per_liter", forecast.fitTo)
        : null
    const price =
      query.metric === AnalyticsMetric.CostIdr
        ? await this.price(dataSource, query.contractorId ?? null, forecast.fitTo)
        : null
    const conversion = factor?.value ?? price?.value ?? null
    const snapshot = await this.calculation.calculate({
      activity: query.activity,
      contractorId: query.contractorId,
      from: range.from,
      periodType: query.periodType ?? PeriodType.Day,
      to: range.to,
    })
    return {
      data: {
        metric: query.metric,
        history: series.map(({ date, value }) => ({ t: date, value })),
        ...convertForecast(forecast, query.metric, conversion),
        conversion: factor ?? price,
        findings:
          conversion === null && query.metric !== AnalyticsMetric.FuelLiters
            ? [
                query.metric === AnalyticsMetric.CostIdr
                  ? "PRICE_MISSING"
                  : "EMISSION_FACTOR_MISSING",
              ]
            : [],
      },
      provenance: {
        ...snapshot.provenance,
        ...(factor === null ? {} : { emissionFactorEffectiveFrom: [factor.effectiveFrom] }),
        ...(price === null ? {} : { priceEffectiveFrom: [price.effectiveFrom] }),
      },
    }
  }

  async simulate(input: SimulationInputDto) {
    const date = today()
    const from = `${date.slice(0, 7)}-01`
    const current = await this.calculation.previewBaseline(
      { contractorId: input.contractorId, from, to: date },
      {}
    )
    const overrides: BaselineOverrides = {
      annualTargetBcm: input.annualTargetBcm,
      availabilityByActivity: Object.fromEntries(
        (input.availabilityOverrides ?? []).map((override) => [override.activity, override])
      ),
      fuelRateByUnitType: Object.fromEntries(
        (input.fuelRateOverrides ?? []).map((override) => [override.unitTypeId, override.lPerHr])
      ),
      haulDistanceKm: input.haulDistanceKm,
      populationByUnitType: Object.fromEntries(
        (input.populationOverrides ?? []).map((override) => [override.unitTypeId, override.qty])
      ),
    }
    const simulated = await this.calculation.previewBaseline(
      { contractorId: input.contractorId, from, to: date },
      overrides
    )
    return {
      data: {
        simulated: true,
        baseline: current,
        simulatedBaseline: simulated,
        delta: this.baselineDelta(
          current.byActivity,
          simulated.byActivity,
          current.total,
          simulated.total
        ),
      },
      provenance: {
        engineVersion: ENGINE_VERSION,
        monthlyPlanIds: [
          ...new Set([...current.monthlyPlanIds, ...simulated.monthlyPlanIds]),
        ].sort(),
        spoVersionIds: [...new Set([...current.spoVersionIds, ...simulated.spoVersionIds])].sort(),
        targetIds: [...new Set([...current.targetIds, ...simulated.targetIds])].sort(),
        denominator: simulated.denominator,
        coverage: null,
        openExceptions: 0,
        provisional: false,
      },
    }
  }

  async dashboard(query: ScopeQuery) {
    const range = defaultRange(query)
    const snapshot = await this.calculation.calculate({
      contractorId: query.contractorId,
      from: range.from,
      periodType: PeriodType.Month,
      to: range.to,
    })
    const dataSource = await this.connection.getDataSource()
    const measured = await this.calculation.measuredSeries({
      contractorId: query.contractorId,
      from: range.from,
      to: range.to,
    })
    const emission = await this.emission(query)
    const cost = await this.cost(query)
    const contractors = await dataSource.query<ContractorRow[]>(
      `SELECT id::text, code, name FROM contractors WHERE is_active ORDER BY code`
    )
    const ranking = await Promise.all(
      contractors.map(async (contractor) => {
        const result = await this.calculation.calculate({
          contractorId: contractor.id,
          from: range.from,
          periodType: PeriodType.Month,
          to: range.to,
        })
        return { contractor, result: result.result }
      })
    )
    const pendingReviewRows = await dataSource.query<Array<{ count: number }>>(
      `SELECT COUNT(*)::int AS count FROM ingest_batches
        WHERE status = 'needs_review' AND ($1::uuid IS NULL OR contractor_id = $1::uuid)
          AND business_date BETWEEN $2::date AND $3::date`,
      [query.contractorId ?? null, range.from, range.to]
    )
    const openExceptionRows = await dataSource.query<Array<{ count: number }>>(
      `SELECT COUNT(*)::int AS count FROM ingest_exceptions e
        JOIN ingest_batches b ON b.id = e.batch_id
        WHERE e.status = 'pending' AND ($1::uuid IS NULL OR b.contractor_id = $1::uuid)
          AND b.business_date BETWEEN $2::date AND $3::date`,
      [query.contractorId ?? null, range.from, range.to]
    )
    const contractorExceptionRows = await dataSource.query<
      Array<{ contractorId: string; count: number }>
    >(
      `SELECT b.contractor_id::text AS "contractorId", COUNT(*)::int AS count
         FROM ingest_exceptions e
         JOIN ingest_batches b ON b.id = e.batch_id
        WHERE e.status = 'pending'
          AND b.business_date BETWEEN $1::date AND $2::date
        GROUP BY b.contractor_id`,
      [range.from, range.to]
    )
    const contractorExceptionCounts = new Map(
      contractorExceptionRows.map((row) => [row.contractorId, row.count])
    )
    const missingBatches = await dataSource.query<
      Array<{ contractorId: string; contractorName: string; businessDate: string; shift: string }>
    >(
      `WITH slots AS (
         SELECT c.id AS contractor_id, c.name AS contractor_name,
                d::date AS business_date, shift
           FROM contractors c
           CROSS JOIN generate_series($2::date, $3::date, interval '1 day') d
           CROSS JOIN unnest(ARRAY['1', '2']::text[]) shift
          WHERE c.is_active
            AND ($1::uuid IS NULL OR c.id = $1::uuid)
       )
       SELECT s.contractor_id::text AS "contractorId", s.contractor_name AS "contractorName",
              s.business_date::text AS "businessDate", s.shift
         FROM slots s
        WHERE NOT EXISTS (
          SELECT 1 FROM ingest_batches b
           WHERE b.contractor_id = s.contractor_id
             AND b.business_date = s.business_date
             AND b.shift::text = s.shift
             AND b.status IN ('accepted', 'needs_review')
        )
        ORDER BY s.business_date, s.contractor_id, s.shift`,
      [query.contractorId ?? null, range.from, range.to]
    )
    const trend = [...new Set(measured.map((row) => row.date))].map((date) => {
      const rows = measured.filter((row) => row.date === date)
      const production = rows.map((row) => row.productionBcm)
      return {
        t: date,
        frActual:
          production.every((item) => item !== null) &&
          production.reduce((total, item) => total + (item ?? 0), 0) > 0
            ? rows.reduce((total, row) => total + row.fuelLiters, 0) /
              production.reduce((total, item) => total + (item ?? 0), 0)
            : null,
        frBaseline: null,
        fuelLiters: rows.reduce((total, row) => total + row.fuelLiters, 0),
        productionBcm: production.every((item) => item !== null)
          ? production.reduce((total, item) => total + (item ?? 0), 0)
          : null,
      }
    })
    return {
      data: {
        byActivity: snapshot.results
          .filter((result) => result.activity !== null)
          .map((result) => ({
            activity: result.activity,
            frActual: result.frActual,
            frBaseline: result.frBaseline,
            fuelLiters: result.fuelLiters,
            sharePct:
              snapshot.result?.fuelLiters && snapshot.result.fuelLiters > 0
                ? (result.fuelLiters / snapshot.result.fuelLiters) * 100
                : null,
          })),
        cost: cost.data,
        emission: emission.data,
        missingBatches,
        openExceptions: openExceptionRows[0]?.count ?? 0,
        period: range,
        pendingReview: pendingReviewRows[0]?.count ?? 0,
        total: snapshot.result,
        trend,
        ranking: ranking
          .map(({ contractor, result }) => ({
            contractorId: contractor.id,
            contractorCode: contractor.code,
            contractorName: contractor.name,
            frActual: result?.frActual ?? null,
            frBaseline: result?.frBaseline ?? null,
            deviationPct: result?.deviationPct ?? null,
            fuelLiters: result?.fuelLiters ?? null,
            productionBcm: result?.productionBcm ?? null,
            openExceptions: contractorExceptionCounts.get(contractor.id) ?? 0,
          }))
          .sort(
            (left, right) => (right.deviationPct ?? -Infinity) - (left.deviationPct ?? -Infinity)
          ),
      },
      provenance: snapshot.provenance,
    }
  }

  async fuelClaim(query: ScopeQuery) {
    const range = defaultRange(query)
    const snapshot = await this.calculation.calculate({
      contractorId: query.contractorId,
      from: range.from,
      periodType: PeriodType.Month,
      to: range.to,
    })
    const result = snapshot.result
    const price =
      query.contractorId === undefined
        ? null
        : await this.price(await this.connection.getDataSource(), query.contractorId, range.to)
    const baselineFuel =
      result !== null && result.frBaseline !== null && result.productionBcm !== null
        ? result.frBaseline * result.productionBcm
        : null
    const varianceLiters =
      result === null || baselineFuel === null ? null : result.fuelLiters - baselineFuel
    return {
      data: {
        period: range,
        productionActualBcm: result?.productionBcm ?? null,
        fuelClaimedLiters: result?.fuelLiters ?? null,
        fuelBaselineLiters: baselineFuel,
        varianceLiters,
        variancePct:
          baselineFuel === null || baselineFuel === 0
            ? null
            : ((varianceLiters ?? 0) / baselineFuel) * 100,
        varianceIdr:
          varianceLiters === null || price === null ? null : varianceLiters * price.value,
        attribution: result?.attribution ?? null,
        dataQuality: {
          coverage: snapshot.provenance.coverage,
          openExceptions: snapshot.provenance.openExceptions,
          provisional: snapshot.provenance.provisional,
        },
        finding: varianceLiters === null ? null : "VARIANCE_REQUIRES_INVESTIGATION",
        price,
      },
      provenance: {
        ...snapshot.provenance,
        priceEffectiveFrom: price === null ? [] : [price.effectiveFrom],
      },
    }
  }

  async gapSolver(contractorId: string | undefined, targetPeriod: string) {
    const [year, month] = targetPeriod.split("-").map(Number)
    const monthStart = `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-01`
    const nextMonth = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
    const monthEnd = dateShift(nextMonth, -1)
    const now = today()
    const asOf = now < monthEnd ? now : monthEnd
    const snapshot = await this.calculation.calculate({
      contractorId,
      from: monthStart,
      periodType: PeriodType.Day,
      to: asOf,
    })
    const dataSource = await this.connection.getDataSource()
    const plan = await this.planMetric(dataSource, contractorId, monthStart)
    const targetRows = await dataSource.query<Array<{ target_bcm: string }>>(
      `SELECT target_bcm::text FROM production_targets WHERE year = $1`,
      [year]
    )
    if (plan.length === 0 || targetRows[0] === undefined)
      throw new UnprocessableEntityException({
        code: "PLAN_MISSING",
        message: "A monthly plan and annual production target are required",
      })
    const target = Number(plan[0]?.monthly_target)
    const actual = snapshot.result?.productionBcm ?? null
    const elapsedHours = Math.max(
      1,
      (new Date(`${asOf}T00:00:00Z`).getTime() - new Date(`${monthStart}T00:00:00Z`).getTime()) /
        3_600_000 +
        24
    )
    const remainingHours = Math.max(
      0,
      (new Date(`${monthEnd}T23:59:59Z`).getTime() - new Date(`${asOf}T00:00:00Z`).getTime()) /
        3_600_000
    )
    const gap = actual === null ? null : Math.max(0, target - actual)
    const currentRate = actual === null ? null : actual / elapsedHours
    const requiredRate = gap === null ? null : remainingHours > 0 ? gap / remainingHours : null
    const assessment = {
      targetBcm: target,
      actualToDateBcm: actual,
      gapBcm: gap,
      elapsedHours,
      remainingHours,
      currentRateBcmPerHr: currentRate,
      requiredRateBcmPerHr: requiredRate,
      onTrack:
        gap !== null && requiredRate !== null && currentRate !== null
          ? gap === 0 || requiredRate <= currentRate
          : null,
    }
    if (assessment.onTrack !== false || remainingHours <= 0 || gap === null) {
      return { data: { gap: assessment, options: [] }, provenance: snapshot.provenance }
    }
    const currentBaseline = await this.calculation.previewBaseline(
      { contractorId, from: monthStart, to: asOf },
      {}
    )
    const options = await this.solveOptions(
      dataSource,
      contractorId,
      asOf,
      plan,
      gap,
      remainingHours,
      currentBaseline
    )
    return {
      data: { gap: assessment, options: options.slice(0, 3) },
      provenance: snapshot.provenance,
    }
  }

  private async solveOptions(
    dataSource: DataSource,
    contractorId: string | undefined,
    asOf: string,
    plan: PlanMetricRow[],
    gap: number,
    remainingHours: number,
    currentBaseline: Awaited<ReturnType<CalculationService["previewBaseline"]>>
  ) {
    const haulRows = plan.filter((row) => row.activity === Activity.Hauling)
    const haulUnits = haulRows.reduce((total, row) => total + row.planned_qty, 0)
    const haulRow = haulRows[0]
    const distance = Number(haulRow?.haul_distance_km)
    const ua = Number(haulRow?.ua)
    const pa = Number(haulRow?.pa)
    const productivity = distance > 0.4 ? haulerProductivity(distance) : null
    if (
      productivity === null ||
      haulUnits <= 0 ||
      !Number.isFinite(ua) ||
      ua <= 0 ||
      !Number.isFinite(pa) ||
      pa <= 0
    )
      return []
    const price = await this.price(dataSource, contractorId ?? null, asOf)
    const emissionFactor = await this.setting(dataSource, "emission_factor_kg_co2e_per_liter", asOf)
    if (price === null || emissionFactor === null || currentBaseline.total === null) return []
    const currentTotal = currentBaseline.total
    const unitGain = productivity * remainingHours * ua
    const addUnits = Math.ceil(gap / unitGain)
    const options: Array<Record<string, unknown>> = []
    const simulate = async (
      input: SimulationInputDto,
      productionBcm: number,
      formula: string,
      inputs: Record<string, unknown>,
      assumptions: string[],
      sideEffects: string[],
      lever: string,
      summary: string
    ) => {
      const simulated = await this.calculation.previewBaseline(
        { contractorId, from: asOf.slice(0, 7) + "-01", to: asOf },
        {
          haulDistanceKm: input.haulDistanceKm,
          populationByUnitType: Object.fromEntries(
            (input.populationOverrides ?? []).map((override) => [override.unitTypeId, override.qty])
          ),
          availabilityByActivity: Object.fromEntries(
            (input.availabilityOverrides ?? []).map((override) => [override.activity, override])
          ),
        }
      )
      if (simulated.total === null) return
      const frLPerBcm = simulated.total - currentTotal
      const fuelDelta = frLPerBcm * productionBcm
      options.push({
        lever,
        summary,
        formula,
        inputs: {
          ...inputs,
          simulatedBaselineFr: {
            value: simulated.total,
            unit: "L/BCM",
            source: "calculation.previewBaseline",
          },
          fuelPrice: { value: price.value, unit: "IDR/L", source: "fuel_prices" },
          emissionFactor: {
            value: emissionFactor.value,
            unit: "kgCO2e/L",
            source: "app_settings.emission_factor_kg_co2e_per_liter",
          },
        },
        assumptions,
        impact: {
          productionBcm,
          frLPerBcm,
          costIdr: fuelDelta * price.value,
          emissionKgCo2e: fuelDelta * emissionFactor.value,
        },
        sideEffects,
        confidence: "medium",
      })
    }
    if (addUnits > 0 && addUnits <= 1000) {
      await simulate(
        {
          contractorId,
          populationOverrides: [
            {
              unitTypeId: haulRow?.unit_type_id ?? "",
              qty: (haulRow?.planned_qty ?? 0) + addUnits,
            },
          ],
        },
        addUnits * unitGain,
        "FR' = calculation.previewBaseline(population') − calculation.previewBaseline(population)",
        {
          gap: { value: gap, unit: "BCM", source: "production_targets" },
          addedUnits: { value: addUnits, unit: "units", source: "gap solver" },
          productivity: {
            value: productivity,
            unit: "BCM/hr",
            source: "haulerProductivity(monthly_plans.haul_distance_km)",
          },
          remainingHours: { value: remainingHours, unit: "hr", source: "target period" },
          uaEffective: { value: ua, unit: "ratio", source: "spo_availability" },
        },
        ["Added units operate for every remaining hour", "Fleet cap is 1,000 added units"],
        ["Unit population increases Supporting and Dewatering baseline Fuel Ratio"],
        "add_haul_units",
        `Add ${addUnits} hauling units for the remaining period`
      )
    }
    let low = 0.400001
    let high = distance
    if (haulerProductivity(low) * haulUnits * remainingHours * ua >= gap) {
      for (let index = 0; index < 50; index += 1) {
        const middle = (low + high) / 2
        if (haulerProductivity(middle) * haulUnits * remainingHours * ua >= gap) low = middle
        else high = middle
      }
      const newDistance = high
      await simulate(
        { contractorId, haulDistanceKm: newDistance },
        gap,
        "p(d') × haul_units × remaining_hours × UA >= gap; FR' from calculation.previewBaseline",
        {
          currentDistanceKm: {
            value: distance,
            unit: "km",
            source: "monthly_plans.haul_distance_km",
          },
          targetDistanceKm: {
            value: newDistance,
            unit: "km",
            source: "numeric inversion of haulerProductivity",
          },
          haulUnits: { value: haulUnits, unit: "units", source: "monthly_plan_units" },
          remainingHours: {
            value: remainingHours,
            unit: "hr",
            source: "derived from target period",
          },
          uaEffective: { value: ua, unit: "ratio", source: "spo_availability" },
        },
        [
          "Fleet size and availability remain unchanged",
          "Distance stays above the 0.4 km model floor",
        ],
        ["Shorter haul distance changes hauling productivity and baseline Fuel Ratio"],
        "reduce_haul_distance",
        `Reduce haul distance from ${distance} km to ${newDistance.toFixed(3)} km`
      )
    }
    const uaCeiling = 0.85
    const requiredUa = ua * requiredRatio(gap, unitGain)
    if (requiredUa <= uaCeiling) {
      await simulate(
        {
          contractorId,
          availabilityOverrides: [{ activity: Activity.Hauling, pa, ua: requiredUa }],
        },
        gap,
        "UA' = UA × required_production / current_production_capacity; FR' from calculation.previewBaseline",
        {
          currentUa: { value: ua, unit: "ratio", source: "spo_availability" },
          requiredUa: { value: requiredUa, unit: "ratio", source: "inverse productivity model" },
          ceiling: { value: uaCeiling, unit: "ratio", source: "gap-solver configuration" },
        },
        ["PA remains unchanged", "UA cannot exceed the configured 0.85 ceiling"],
        ["Higher UA increases production capacity without adding population"],
        "raise_utilisation",
        `Raise effective UA from ${ua} to ${requiredUa.toFixed(3)}`
      )
    }
    return options
  }

  private async cachedForecast(
    dataSource: DataSource,
    series: DailySeriesPoint[],
    contractorId: string | undefined,
    activity: Activity | undefined,
    horizonDays: number
  ): Promise<ForecastResult> {
    const hash = forecastInputsHash(series, contractorId, activity, horizonDays)
    const scope = scopeType(contractorId, activity)
    const cached = await dataSource.query<
      {
        method: string
        params: Record<string, number>
        fit_from: string
        fit_to: string
        points: ForecastResult["points"]
        quality: ForecastResult["quality"] | null
        inputs_hash: string | null
      }[]
    >(
      `SELECT method, params, fit_from::text, fit_to::text, points, quality, inputs_hash
         FROM forecasts
        WHERE scope_type = $1::scope_type_enum
          AND contractor_id IS NOT DISTINCT FROM $2::uuid
          AND activity IS NOT DISTINCT FROM $3::activity_enum
          AND metric = 'fuel_liters'::metric_enum
          AND inputs_hash = $4
        ORDER BY generated_at DESC LIMIT 1`,
      [scope, contractorId ?? null, activity ?? null, hash]
    )
    const current = cached[0]
    if (current !== undefined && current.quality !== null) {
      return {
        fitFrom: current.fit_from,
        fitTo: current.fit_to,
        method: current.method,
        params: current.params,
        points: current.points,
        quality: current.quality,
      }
    }
    const result = fitForecast(series, horizonDays)
    await dataSource.query(
      `INSERT INTO forecasts
        (scope_type, contractor_id, activity, metric, method, params, fit_from, fit_to,
         horizon_days, points, quality, inputs_hash, source_from, source_to)
       VALUES ($1::scope_type_enum, $2::uuid, $3::activity_enum, 'fuel_liters'::metric_enum,
               $4, $5::jsonb, $6::date, $7::date, $8, $9::jsonb, $10::jsonb, $11, $12::date, $13::date)`,
      [
        scope,
        contractorId ?? null,
        activity ?? null,
        result.method,
        JSON.stringify(result.params),
        result.fitFrom,
        result.fitTo,
        horizonDays,
        JSON.stringify(result.points),
        JSON.stringify(result.quality),
        hash,
        series[0]?.date,
        series.at(-1)?.date,
      ]
    )
    return result
  }

  private async cachedMlForecast(
    dataSource: DataSource,
    series: DailySeriesPoint[],
    contractorId: string | undefined,
    activity: Activity | undefined,
    horizonDays: number
  ): Promise<ForecastResult> {
    const readiness = await this.inference.readiness()
    const model = readiness.models.forecast
    const hash = forecastInputsHash(
      series,
      contractorId,
      activity,
      horizonDays,
      ForecastQueryMethod.Ml,
      model.model_version,
      model.artifact_hash
    )
    const scope = scopeType(contractorId, activity)
    const cached = await dataSource.query<
      {
        method: string
        params: Record<string, unknown>
        fit_from: string
        fit_to: string
        points: ForecastResult["points"]
        quality: ForecastResult["quality"] | null
        provenance: Record<string, unknown> | null
      }[]
    >(
      `SELECT method, params, fit_from::text, fit_to::text, points, quality, provenance
         FROM forecasts
        WHERE scope_type = $1::scope_type_enum
          AND contractor_id IS NOT DISTINCT FROM $2::uuid
          AND activity IS NOT DISTINCT FROM $3::activity_enum
          AND metric = 'fuel_liters'::metric_enum
          AND inputs_hash = $4
          AND model_version = $5
          AND artifact_hash = $6
        ORDER BY generated_at DESC LIMIT 1`,
      [
        scope,
        contractorId ?? null,
        activity ?? null,
        hash,
        model.model_version,
        model.artifact_hash,
      ]
    )
    const current = cached[0]
    if (current !== undefined && current.quality !== null && current.provenance !== null) {
      return {
        fitFrom: current.fit_from,
        fitTo: current.fit_to,
        method: current.method,
        params: current.params,
        points: current.points,
        provenance: current.provenance,
        quality: current.quality,
      }
    }

    const response = await this.inference.forecast({
      horizon_days: horizonDays,
      series: series.map(({ date, value }) => ({ date, value })),
    })
    const points = response.t.map((t, index) => ({
      lower: response.lower[index] ?? 0,
      t,
      upper: response.upper[index] ?? 0,
      yhat: response.yhat[index] ?? 0,
    }))
    const provenance = {
      artifactHash: response.provenance.artifact_hash ?? model.artifact_hash,
      artifactKind: response.provenance.artifact_kind ?? "forecast",
      findings: response.provenance.findings ?? [],
      modelVersion: response.model_version,
      trainingSource: response.provenance.training_source,
    }
    await dataSource.query(
      `INSERT INTO forecasts
        (scope_type, contractor_id, activity, metric, method, params, fit_from, fit_to,
         horizon_days, points, quality, inputs_hash, source_from, source_to,
         model_version, artifact_hash, provenance)
       VALUES ($1::scope_type_enum, $2::uuid, $3::activity_enum, 'fuel_liters'::metric_enum,
               $4, $5::jsonb, $6::date, $7::date, $8, $9::jsonb, $10::jsonb, $11, $12::date,
               $13::date, $14, $15, $16::jsonb)`,
      [
        scope,
        contractorId ?? null,
        activity ?? null,
        response.method,
        JSON.stringify(response.params),
        response.fit_from,
        response.fit_to,
        horizonDays,
        JSON.stringify(points),
        JSON.stringify(response.quality),
        hash,
        series[0]?.date,
        series.at(-1)?.date,
        response.model_version,
        provenance.artifactHash,
        JSON.stringify(provenance),
      ]
    )
    return {
      fitFrom: response.fit_from,
      fitTo: response.fit_to,
      method: response.method,
      params: response.params,
      points,
      provenance,
      quality: response.quality,
    }
  }

  private async fuelRows(query: ScopeQuery): Promise<FuelRow[]> {
    const rows: MeasuredSeriesRow[] = await this.calculation.measuredSeries({
      activity: query.activity,
      contractorId: query.contractorId,
      from: query.from ?? dateShift(today(), -29),
      to: query.to ?? today(),
    })
    return rows.map((row) => ({
      activity: row.activity,
      contractor_id: row.contractorId,
      date: row.date,
      fuel_liters: String(row.fuelLiters),
      production_bcm: row.productionBcm === null ? null : String(row.productionBcm),
    }))
  }

  private series(rows: FuelRow[]): DailySeriesPoint[] {
    const values = new Map<string, number>()
    for (const row of rows)
      values.set(row.date, (values.get(row.date) ?? 0) + Number(row.fuel_liters))
    return [...values.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, value]) => ({ date, value }))
  }

  private async setting(dataSource: DataSource, key: string, date: string) {
    const rows = await dataSource.query<SettingRow[]>(
      `SELECT value, source_note, effective_from::text
         FROM app_settings
        WHERE key = $1 AND effective_from <= $2::date
          AND (effective_to IS NULL OR effective_to >= $2::date)
        ORDER BY effective_from DESC LIMIT 1`,
      [key, date]
    )
    const row = rows[0]
    if (row === undefined) return null
    const value = typeof row.value === "number" ? row.value : Number(row.value)
    return Number.isFinite(value)
      ? { value, sourceNote: row.source_note, effectiveFrom: row.effective_from }
      : null
  }

  private async price(dataSource: DataSource, contractorId: string | null, date: string) {
    const rows = await dataSource.query<PriceRow[]>(
      `SELECT price_idr_per_liter::text, effective_from::text, source_note
         FROM fuel_prices
        WHERE (contractor_id = $1::uuid OR contractor_id IS NULL)
          AND effective_from <= $2::date
          AND (effective_to IS NULL OR effective_to >= $2::date)
        ORDER BY (contractor_id IS NULL), effective_from DESC LIMIT 1`,
      [contractorId, date]
    )
    const row = rows[0]
    if (row === undefined) return null
    const value = Number(row.price_idr_per_liter)
    if (!Number.isFinite(value)) return null
    return {
      value,
      effectiveFrom: row.effective_from,
      sourceNote: row.source_note,
    }
  }

  private async planMetric(
    dataSource: DataSource,
    contractorId: string | undefined,
    monthStart: string
  ) {
    return dataSource.query<PlanMetricRow[]>(
      `SELECT p.haul_distance_km::text, p.ob_target_bcm::text AS monthly_target,
              u.unit_type_id::text, u.planned_qty, t.activity,
              a.pa::text, a.ua::text
         FROM monthly_plans p
         JOIN monthly_plan_units u ON u.monthly_plan_id = p.id
         JOIN unit_types t ON t.id = u.unit_type_id
         LEFT JOIN LATERAL (
           SELECT pa, ua FROM spo_availability a0
            WHERE a0.activity = t.activity AND a0.effective_from <= $2::date
              AND (a0.effective_to IS NULL OR a0.effective_to >= $2::date)
            ORDER BY a0.effective_from DESC LIMIT 1
         ) a ON true
        WHERE ($1::uuid IS NULL OR p.contractor_id = $1::uuid)
          AND make_date(p.year, p.month, 1) = $2::date`,
      [contractorId ?? null, monthStart]
    )
  }

  private baselineDelta(
    current: Record<Activity, number | null>,
    simulated: Record<Activity, number | null>,
    currentTotal: number | null,
    simulatedTotal: number | null
  ) {
    return {
      byActivity: Object.fromEntries(
        Object.values(Activity).map((activity) => [
          activity,
          current[activity] === null || simulated[activity] === null
            ? null
            : simulated[activity] - current[activity],
        ])
      ),
      total:
        currentTotal === null || simulatedTotal === null ? null : simulatedTotal - currentTotal,
    }
  }
}

function requiredRatio(gap: number, capacity: number): number {
  return capacity <= 0 ? Number.POSITIVE_INFINITY : 1 + gap / capacity
}
