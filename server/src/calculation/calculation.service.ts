import { Injectable } from "@nestjs/common"
import type { DataSource, EntityManager } from "typeorm"

import { AuditService } from "@/audit/audit.service"
import { DatabaseConnectionService } from "@/database/database-connection.service"
import { Activity, PeriodType, ScopeType } from "@/database/entities/database.enums"

import type {
  BaselineOverrides,
  BaselinePreview,
  CalculationFinding,
  CalculationRow,
  Coverage,
} from "./calculation.types"
import {
  actualProduction,
  attributeChain,
  calculationInputsHash,
  coverage,
  COVERAGE_FLOOR,
  effectiveWorkingHours,
  ENGINE_VERSION,
  expectedShiftSlots,
  familyA,
  familyB,
  haulerProductivity,
  PRODUCTION_MISMATCH_TOLERANCE,
  rollup,
  totalFromComponents,
  WORKBOOK_DENOMINATOR_LEGACY,
} from "./calculation-engine"

export interface FuelRatioQuery {
  contractorId?: string
  activity?: Activity
  periodType: PeriodType
  from: string
  to: string
  legacyDenominator?: boolean
}

export interface Provenance {
  engineVersion: string
  spoVersionIds: string[]
  monthlyPlanIds: string[]
  targetIds: string[]
  denominator: number | null
  coverage: Coverage
  openExceptions: number
  provisional: boolean
}

export interface FuelRatioResult {
  activity: Activity | null
  scope: {
    contractorId: string | null
    activity: Activity | null
    periodType: PeriodType
    periodStart: string
    periodEnd: string
  }
  frActual: number | null
  frBaseline: number | null
  deviationPct: number | null
  fuelLiters: number
  productionBcm: number | null
  productionSource: "hauling" | "loading" | null
  version: number
  findings: CalculationFinding[]
  attribution: ReturnType<typeof attributeChain>
}

export interface AnalyticalSnapshot {
  result: FuelRatioResult | null
  results: FuelRatioResult[]
  provenance: Provenance
}

export interface MeasuredSeriesRow {
  date: string
  contractorId: string
  activity: Activity
  fuelLiters: number
  productionBcm: number | null
}

interface FactRow {
  id: string
  batch_id: string
  contractor_id: string
  unit_type_id: string
  unit_profile_id: string | null
  activity: Activity
  fuel_liters: string
  production_bcm: string | null
  operating_hours: string
  qty_units: number
  batch_status: "accepted" | "needs_review"
  source: string
}

interface PlanRow {
  plan_id: string
  contractor_id: string
  haul_distance_km: string
  unit_type_id: string
  planned_qty: number
  population_source: "planned" | "observed"
  activity: Activity
  fuel_mid: string | null
  fuel_spo_id: string | null
  productivity: string | null
  productivity_spo_id: string | null
  availability_id: string | null
  pa: string | null
  ua: string | null
  fuel_effective_from: string | null
  productivity_effective_from: string | null
  availability_effective_from: string | null
}

interface TargetRow {
  id: string
  target_bcm: string
}

interface ResultKey {
  scopeType: ScopeType
  contractorId: string | null
  activity: Activity | null
}

function number(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function datePart(date: string): { year: number; month: number } {
  const [year, month] = date.split("-").map(Number)
  if (!Number.isInteger(year) || !Number.isInteger(month)) throw new Error("Invalid date")
  return { month, year }
}

function dateEnd(periodType: PeriodType, from: string, to: string): string {
  if (periodType === PeriodType.Year) return `${from.slice(0, 4)}-12-31`
  if (periodType === PeriodType.Month) {
    const [year, month] = from.slice(0, 7).split("-").map(Number)
    return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  }
  return to
}

function scopeFor(contractorId: string | undefined, activity: Activity | undefined): ResultKey {
  if (contractorId !== undefined && activity !== undefined) {
    return { scopeType: ScopeType.ContractorActivity, contractorId, activity }
  }
  if (contractorId !== undefined)
    return { scopeType: ScopeType.Contractor, contractorId, activity: null }
  if (activity !== undefined) return { scopeType: ScopeType.Activity, contractorId: null, activity }
  return { scopeType: ScopeType.Global, contractorId: null, activity: null }
}

@Injectable()
export class CalculationService {
  constructor(
    private readonly connection: DatabaseConnectionService,
    private readonly auditService: AuditService
  ) {}

  async calculate(query: FuelRatioQuery, manager?: EntityManager): Promise<AnalyticalSnapshot> {
    const dataSource = manager?.connection ?? (await this.connection.getDataSource())
    const facts = await this.facts(dataSource, query)
    const plans = await this.observedPopulationFallback(
      dataSource,
      query,
      await this.plans(dataSource, query)
    )
    const targets = await this.targets(dataSource, query)
    const configured = await this.settings(dataSource, query.from)
    const scope = scopeFor(query.contractorId, query.activity)
    const target = targets[0] === undefined ? null : number(targets[0].target_bcm)
    const denominator = query.legacyDenominator === true ? WORKBOOK_DENOMINATOR_LEGACY : target
    const allActual = this.actual(facts, denominator, configured.mismatchTolerance)
    const baselineRows = this.baselineRows(plans, denominator)
    const activities = query.activity === undefined ? Object.values(Activity) : [query.activity]
    const findings = [...allActual.findings, ...baselineRows.findings]
    const resultRows = activities.map((activity) =>
      this.resultForActivity(
        activity,
        facts,
        baselineRows.rows.get(activity) ?? [],
        allActual,
        denominator,
        query,
        scope,
        findings
      )
    )
    const total = this.totalResult(
      resultRows,
      facts,
      baselineRows.rows,
      allActual,
      denominator,
      query,
      scope,
      findings
    )
    const coverageInfo = await this.coverage(dataSource, query, configured.coverageFloor)
    const openExceptions = await this.openExceptions(dataSource, query)
    const provisional = coverageInfo.provisional
    const provenance: Provenance = {
      coverage: coverageInfo.coverage,
      denominator,
      engineVersion: ENGINE_VERSION,
      monthlyPlanIds: [...new Set(plans.map((plan) => plan.plan_id))].sort(),
      openExceptions,
      provisional,
      spoVersionIds: [
        ...new Set(
          plans.flatMap((plan) =>
            [plan.availability_id, plan.fuel_spo_id, plan.productivity_spo_id].filter(
              (value): value is string => value !== null
            )
          )
        ),
      ].sort(),
      targetIds: targets.map((row) => row.id).sort(),
    }
    if (coverageInfo.coverage.presentBatches < coverageInfo.coverage.expectedBatches) {
      const entityId = `coverage:${query.contractorId ?? "global"}:${query.from}:${query.to}`
      await dataSource.query(
        `INSERT INTO notifications (user_id, type, severity, title, body, entity_type, entity_id)
         SELECT u.id, 'coverage.missing_shift', 'warning', 'Shift missing', $1, 'coverage', $2
           FROM users u
          WHERE u.is_active = true AND u.role = 'admin'
            AND NOT EXISTS (
              SELECT 1 FROM notifications n
               WHERE n.user_id = u.id AND n.type = 'coverage.missing_shift' AND n.entity_id = $2
                 AND n.created_at >= now() - interval '1 day'
            )`,
        [
          `${String(coverageInfo.coverage.expectedBatches - coverageInfo.coverage.presentBatches)} shift belum memiliki batch accepted atau needs_review.`,
          entityId,
        ]
      )
    }
    const persisted = await this.persistResults(
      dataSource,
      [...resultRows, total],
      query,
      scope,
      provenance,
      facts,
      plans,
      targets,
      manager === undefined
    )
    const requested =
      query.activity === undefined
        ? (persisted.find((row) => row.activity === null) ?? total)
        : (persisted.find((row) => row.activity === query.activity) ?? resultRows[0] ?? null)
    return { provenance, result: requested ?? null, results: persisted }
  }

  async recompute(query: FuelRatioQuery): Promise<AnalyticalSnapshot> {
    return this.calculate(query)
  }

  async measuredSeries(query: {
    contractorId?: string
    activity?: Activity
    from: string
    to: string
  }): Promise<MeasuredSeriesRow[]> {
    const dataSource = await this.connection.getDataSource()
    const rows = await dataSource.query<
      Array<{
        date: string
        contractor_id: string
        activity: Activity
        fuel_liters: string
        production_bcm: string | null
      }>
    >(
      `SELECT fact.business_date::text AS date, fact.contractor_id::text, fact.activity,
              SUM(fact.fuel_liters)::text AS fuel_liters,
              SUM(fact.production_bcm)::text AS production_bcm
         FROM hourly_facts fact
         JOIN ingest_batches batch ON batch.id = fact.batch_id
        WHERE batch.status IN ('accepted', 'needs_review')
          AND ($1::uuid IS NULL OR fact.contractor_id = $1::uuid)
          AND fact.business_date BETWEEN $2::date AND $3::date
          AND ($4::activity_enum IS NULL OR fact.activity = $4::activity_enum)
        GROUP BY fact.business_date, fact.contractor_id, fact.activity
        ORDER BY fact.business_date, fact.contractor_id, fact.activity`,
      [query.contractorId ?? null, query.from, query.to, query.activity ?? null]
    )
    return rows.map((row) => ({
      activity: row.activity,
      contractorId: row.contractor_id,
      date: row.date,
      fuelLiters: Number(row.fuel_liters),
      productionBcm: row.production_bcm === null ? null : Number(row.production_bcm),
    }))
  }

  async previewBaseline(
    query: Pick<FuelRatioQuery, "contractorId" | "from" | "to">,
    overrides: BaselineOverrides = {}
  ): Promise<BaselinePreview> {
    const dataSource = await this.connection.getDataSource()
    const plans = await this.plans(dataSource, {
      ...query,
      periodType: PeriodType.Month,
    })
    const targets = await this.targets(dataSource, {
      ...query,
      periodType: PeriodType.Month,
    })
    const target = targets[0] === undefined ? null : number(targets[0].target_bcm)
    const denominator = overrides.annualTargetBcm ?? target
    const adjustedPlans = plans.map((plan) => ({
      ...plan,
      haul_distance_km:
        overrides.haulDistanceKm === undefined
          ? plan.haul_distance_km
          : String(overrides.haulDistanceKm),
      planned_qty: overrides.populationByUnitType?.[plan.unit_type_id] ?? plan.planned_qty,
      fuel_mid:
        overrides.fuelRateByUnitType?.[plan.unit_type_id] === undefined
          ? plan.fuel_mid
          : String(overrides.fuelRateByUnitType[plan.unit_type_id]),
      pa:
        overrides.availabilityByActivity?.[plan.activity]?.pa === undefined
          ? plan.pa
          : String(overrides.availabilityByActivity[plan.activity]?.pa),
      ua:
        overrides.availabilityByActivity?.[plan.activity]?.ua === undefined
          ? plan.ua
          : String(overrides.availabilityByActivity[plan.activity]?.ua),
    }))
    const rows = this.baselineRows(adjustedPlans, denominator)
    const byActivity = Object.fromEntries(
      Object.values(Activity).map((activity) => [
        activity,
        activityIsFamilyA(activity)
          ? familyA(rows.rows.get(activity) ?? [])
          : familyB(rows.rows.get(activity) ?? [], denominator ?? 0),
      ])
    ) as Record<Activity, number | null>
    return {
      byActivity,
      denominator,
      monthlyPlanIds: [...new Set(plans.map((plan) => plan.plan_id))].sort(),
      spoVersionIds: [
        ...new Set(
          plans.flatMap((plan) =>
            [plan.availability_id, plan.fuel_spo_id, plan.productivity_spo_id].filter(
              (value): value is string => value !== null
            )
          )
        ),
      ].sort(),
      targetIds: targets.map((targetRow) => targetRow.id).sort(),
      total: totalFromComponents(Object.values(byActivity)),
    }
  }

  async refreshRollups(contractorId: string, businessDate: string): Promise<void> {
    const dataSource = await this.connection.getDataSource()
    await dataSource.transaction(async (manager) => {
      await manager.query(
        `DELETE FROM fact_daily WHERE contractor_id = $1::uuid AND business_date = $2::date`,
        [contractorId, businessDate]
      )
      await manager.query(
        `INSERT INTO fact_daily
          (contractor_id, unit_type_id, activity, business_date, shift, qty_units_avg,
           operating_hours, fuel_liters, production_bcm, rit_count, row_count)
         SELECT fact.contractor_id, fact.unit_type_id, fact.activity, fact.business_date, fact.shift,
                AVG(qty_units), SUM(operating_hours), SUM(fuel_liters), SUM(production_bcm),
                SUM(rit_count), COUNT(*)
           FROM hourly_facts fact
           JOIN ingest_batches batch ON batch.id = fact.batch_id
          WHERE fact.contractor_id = $1::uuid AND fact.business_date = $2::date
            AND batch.status IN ('accepted', 'needs_review')
          GROUP BY fact.contractor_id, fact.unit_type_id, fact.activity, fact.business_date, fact.shift`,
        [contractorId, businessDate]
      )
      await manager.query(
        `INSERT INTO fact_daily
          (contractor_id, unit_type_id, activity, business_date, shift, qty_units_avg,
           operating_hours, fuel_liters, production_bcm, rit_count, row_count)
         SELECT fact.contractor_id, fact.unit_type_id, fact.activity, fact.business_date, NULL,
                AVG(qty_units), SUM(operating_hours), SUM(fuel_liters), SUM(production_bcm),
                SUM(rit_count), COUNT(*)
           FROM hourly_facts fact
           JOIN ingest_batches batch ON batch.id = fact.batch_id
          WHERE fact.contractor_id = $1::uuid AND fact.business_date = $2::date
            AND batch.status IN ('accepted', 'needs_review')
          GROUP BY fact.contractor_id, fact.unit_type_id, fact.activity, fact.business_date`,
        [contractorId, businessDate]
      )
      const { year, month } = datePart(businessDate)
      await manager.query(
        `DELETE FROM fact_monthly WHERE contractor_id = $1::uuid AND year = $2 AND month = $3`,
        [contractorId, year, month]
      )
      await manager.query(
        `INSERT INTO fact_monthly
          (contractor_id, unit_type_id, activity, year, month, operating_hours, fuel_liters, production_bcm)
         SELECT fact.contractor_id, fact.unit_type_id, fact.activity,
                EXTRACT(YEAR FROM fact.business_date)::integer,
                EXTRACT(MONTH FROM fact.business_date)::integer, SUM(fact.operating_hours),
                SUM(fact.fuel_liters), SUM(fact.production_bcm)
           FROM hourly_facts fact
           JOIN ingest_batches batch ON batch.id = fact.batch_id
          WHERE fact.contractor_id = $1::uuid AND fact.business_date >= make_date($2, $3, 1)
            AND fact.business_date < make_date($2, $3, 1) + interval '1 month'
            AND batch.status IN ('accepted', 'needs_review')
          GROUP BY fact.contractor_id, fact.unit_type_id, fact.activity,
                   EXTRACT(YEAR FROM fact.business_date), EXTRACT(MONTH FROM fact.business_date)`,
        [contractorId, year, month]
      )
    })
  }

  private async facts(dataSource: DataSource, query: FuelRatioQuery): Promise<FactRow[]> {
    return dataSource.query(
      `SELECT fact.id::text, fact.batch_id::text, fact.contractor_id::text,
              fact.unit_type_id::text, fact.unit_profile_id::text, fact.activity, fact.fuel_liters::text,
              fact.production_bcm::text, fact.operating_hours::text, fact.qty_units,
              batch.status AS batch_status, fact.source
         FROM hourly_facts fact
         JOIN ingest_batches batch ON batch.id = fact.batch_id
        WHERE ($1::uuid IS NULL OR fact.contractor_id = $1::uuid)
          AND fact.business_date BETWEEN $2::date AND $3::date
          AND batch.status IN ('accepted', 'needs_review')
        ORDER BY fact.id`,
      [query.contractorId ?? null, query.from, query.to]
    )
  }

  private async plans(dataSource: DataSource, query: FuelRatioQuery): Promise<PlanRow[]> {
    return dataSource.query(
      `SELECT p.id::text AS plan_id, p.contractor_id::text, p.haul_distance_km::text,
              u.unit_type_id::text, u.planned_qty, t.activity,
              f.mid_l_per_hr::text AS fuel_mid, f.id::text AS fuel_spo_id,
              f.effective_from::text AS fuel_effective_from,
              sp.bcm_per_hr::text AS productivity, sp.id::text AS productivity_spo_id,
              sp.effective_from::text AS productivity_effective_from,
              a.id::text AS availability_id, a.pa::text, a.ua::text,
              a.effective_from::text AS availability_effective_from,
              'planned'::text AS population_source
         FROM monthly_plans p
         JOIN monthly_plan_units u ON u.monthly_plan_id = p.id
         JOIN unit_types t ON t.id = u.unit_type_id
         LEFT JOIN LATERAL (
           SELECT * FROM spo_fuel_ranges f0
            WHERE f0.unit_type_id = u.unit_type_id
              AND f0.effective_from <= make_date(p.year, p.month, 1)
              AND (f0.effective_to IS NULL OR f0.effective_to >= make_date(p.year, p.month, 1))
            ORDER BY f0.effective_from DESC LIMIT 1
         ) f ON true
         LEFT JOIN LATERAL (
           SELECT * FROM spo_productivity sp0
            WHERE sp0.unit_type_id = u.unit_type_id
              AND sp0.effective_from <= make_date(p.year, p.month, 1)
              AND (sp0.effective_to IS NULL OR sp0.effective_to >= make_date(p.year, p.month, 1))
            ORDER BY sp0.effective_from DESC LIMIT 1
         ) sp ON true
         LEFT JOIN LATERAL (
           SELECT * FROM spo_availability a0
            WHERE a0.activity = t.activity
              AND a0.effective_from <= make_date(p.year, p.month, 1)
              AND (a0.effective_to IS NULL OR a0.effective_to >= make_date(p.year, p.month, 1))
            ORDER BY a0.effective_from DESC LIMIT 1
         ) a ON true
        WHERE ($1::uuid IS NULL OR p.contractor_id = $1::uuid)
          AND make_date(p.year, p.month, 1) <= $3::date
          AND (make_date(p.year, p.month, 1) + interval '1 month - 1 day') >= $2::date
        ORDER BY p.year, p.month, u.unit_type_id`,
      [query.contractorId ?? null, query.from, query.to]
    )
  }

  private async observedPopulationFallback(
    dataSource: DataSource,
    query: FuelRatioQuery,
    plans: PlanRow[]
  ): Promise<PlanRow[]> {
    const observed = await dataSource.query<PlanRow[]>(
      `SELECT p.id::text AS plan_id, p.contractor_id::text, p.haul_distance_km::text,
              fact.unit_type_id::text, AVG(fact.qty_units)::integer AS planned_qty,
              unit.activity, f.mid_l_per_hr::text AS fuel_mid, f.id::text AS fuel_spo_id,
              f.effective_from::text AS fuel_effective_from,
              sp.bcm_per_hr::text AS productivity, sp.id::text AS productivity_spo_id,
              sp.effective_from::text AS productivity_effective_from,
              a.id::text AS availability_id, a.pa::text, a.ua::text,
              a.effective_from::text AS availability_effective_from,
              'observed'::text AS population_source
         FROM monthly_plans p
         JOIN hourly_facts fact ON fact.contractor_id = p.contractor_id
         JOIN ingest_batches batch ON batch.id = fact.batch_id
         JOIN unit_types unit ON unit.id = fact.unit_type_id
         LEFT JOIN LATERAL (
           SELECT * FROM spo_fuel_ranges f0
            WHERE f0.unit_type_id = fact.unit_type_id
              AND f0.effective_from <= make_date(p.year, p.month, 1)
              AND (f0.effective_to IS NULL OR f0.effective_to >= make_date(p.year, p.month, 1))
            ORDER BY f0.effective_from DESC LIMIT 1
         ) f ON true
         LEFT JOIN LATERAL (
           SELECT * FROM spo_productivity sp0
            WHERE sp0.unit_type_id = fact.unit_type_id
              AND sp0.effective_from <= make_date(p.year, p.month, 1)
              AND (sp0.effective_to IS NULL OR sp0.effective_to >= make_date(p.year, p.month, 1))
            ORDER BY sp0.effective_from DESC LIMIT 1
         ) sp ON true
         LEFT JOIN LATERAL (
           SELECT * FROM spo_availability a0
            WHERE a0.activity = unit.activity
              AND a0.effective_from <= make_date(p.year, p.month, 1)
              AND (a0.effective_to IS NULL OR a0.effective_to >= make_date(p.year, p.month, 1))
            ORDER BY a0.effective_from DESC LIMIT 1
         ) a ON true
        WHERE ($1::uuid IS NULL OR p.contractor_id = $1::uuid)
          AND fact.business_date BETWEEN $2::date AND $3::date
          AND batch.status IN ('accepted', 'needs_review')
          AND make_date(p.year, p.month, 1) <= $3::date
          AND (make_date(p.year, p.month, 1) + interval '1 month - 1 day') >= $2::date
          AND NOT EXISTS (
            SELECT 1 FROM monthly_plan_units explicit_unit
             WHERE explicit_unit.monthly_plan_id = p.id
               AND explicit_unit.unit_type_id = fact.unit_type_id
          )
        GROUP BY p.id, p.contractor_id, p.haul_distance_km, p.year, p.month,
                 fact.unit_type_id, unit.activity, f.mid_l_per_hr, f.id, f.effective_from,
                 sp.bcm_per_hr, sp.id, sp.effective_from, a.id, a.pa, a.ua, a.effective_from
        ORDER BY p.year, p.month, fact.unit_type_id`,
      [query.contractorId ?? null, query.from, query.to]
    )
    return [...plans, ...observed]
  }

  private async targets(dataSource: DataSource, query: FuelRatioQuery): Promise<TargetRow[]> {
    const { year } = datePart(query.from)
    return dataSource.query(
      `SELECT id::text, target_bcm::text FROM production_targets WHERE year = $1`,
      [year]
    )
  }

  private actual(facts: FactRow[], denominator: number | null, tolerance: number) {
    const hauling = facts.filter((fact) => fact.activity === Activity.Hauling)
    const loading = facts.filter((fact) => fact.activity === Activity.Loading)
    const haulingProduction = rollup(
      hauling.map((fact) => ({ fuelLiters: 0, productionBcm: Number(fact.production_bcm) }))
    ).productionBcm
    const loadingProduction = rollup(
      loading.map((fact) => ({ fuelLiters: 0, productionBcm: Number(fact.production_bcm) }))
    ).productionBcm
    const allFuel = facts.reduce((sum, fact) => sum + Number(fact.fuel_liters), 0)
    return {
      ...actualProduction(allFuel, haulingProduction, loadingProduction, tolerance),
      denominator,
    }
  }

  private baselineRows(plans: PlanRow[], denominator: number | null) {
    const rows = new Map<Activity, CalculationRow[]>()
    const findings: CalculationFinding[] = []
    for (const activity of Object.values(Activity)) rows.set(activity, [])
    for (const plan of plans) {
      const fuelRate = number(plan.fuel_mid)
      let productivity = number(plan.productivity)
      let ewh: number | null = null
      if (activityIsHauling(plan.activity))
        productivity = haulerProductivity(Number(plan.haul_distance_km))
      if (activityIsSupport(plan.activity)) {
        const pa = number(plan.pa)
        const ua = number(plan.ua)
        ewh = pa !== null && ua !== null ? effectiveWorkingHours(pa, ua) : null
      }
      rows.get(plan.activity)?.push({
        fuelRate,
        id: plan.unit_type_id,
        populationSource: plan.population_source,
        productivity,
        qty: plan.planned_qty,
        ewh,
      })
      if (fuelRate === null)
        findings.push({
          code: "SPO_MISSING",
          message: `Fuel SPO is missing for ${plan.unit_type_id}`,
        })
      if (activityIsHauling(plan.activity) && productivity === null)
        findings.push({
          code: "SPO_MISSING",
          message: `Productivity SPO is missing for ${plan.unit_type_id}`,
        })
      if (activityIsSupport(plan.activity) && ewh === null)
        findings.push({
          code: "SPO_MISSING",
          message: `Availability SPO is missing for ${plan.activity}`,
        })
      if (plan.population_source === "observed")
        findings.push({
          code: "BASELINE_POPULATION_OBSERVED",
          message: `Observed population is used for ${plan.unit_type_id}`,
        })
    }
    if (plans.length === 0)
      findings.push({
        code: "PLAN_MISSING",
        message: "No monthly plan is available for the requested period",
      })
    return { rows, findings, denominator }
  }

  private actualRows(facts: FactRow[], activity?: Activity): CalculationRow[] {
    const grouped = new Map<
      string,
      {
        activity: Activity
        fuel: number
        operating: number
        production: number
        qty: number
        count: number
        hasNullProduction: boolean
        unitTypeId: string
      }
    >()
    for (const fact of facts) {
      if (activity !== undefined && fact.activity !== activity) continue
      const key = `${fact.activity}:${fact.unit_type_id}`
      const current = grouped.get(key) ?? {
        activity: fact.activity,
        count: 0,
        fuel: 0,
        hasNullProduction: false,
        operating: 0,
        production: 0,
        qty: 0,
        unitTypeId: fact.unit_type_id,
      }
      current.count += 1
      current.fuel += Number(fact.fuel_liters)
      current.operating += Number(fact.operating_hours)
      current.production += Number(fact.production_bcm ?? 0)
      current.qty += fact.qty_units
      current.hasNullProduction ||= fact.production_bcm === null
      grouped.set(key, current)
    }
    return [...grouped.values()].map((group) => {
      const averageQty = group.count > 0 ? group.qty / group.count : 0
      return {
        activity: group.activity,
        ewh: averageQty > 0 ? group.operating / averageQty : null,
        fuelRate: group.operating > 0 ? group.fuel / group.operating : null,
        id: group.unitTypeId,
        productivity:
          group.operating > 0 && !group.hasNullProduction
            ? group.production / group.operating
            : null,
        qty: averageQty,
      }
    })
  }

  private resultForActivity(
    activity: Activity,
    facts: FactRow[],
    baselineRows: CalculationRow[],
    actual: ReturnType<CalculationService["actual"]>,
    denominator: number | null,
    query: FuelRatioQuery,
    scope: ResultKey,
    findings: CalculationFinding[]
  ): FuelRatioResult {
    const activityFacts = facts.filter((fact) => fact.activity === activity)
    const fuelLiters = activityFacts.reduce((sum, fact) => sum + Number(fact.fuel_liters), 0)
    const frActual =
      actual.productionBcm === null || actual.productionBcm <= 0
        ? null
        : fuelLiters / actual.productionBcm
    const frBaseline = activityIsFamilyA(activity)
      ? familyA(baselineRows)
      : familyB(baselineRows, denominator ?? 0)
    const actualRows = this.actualRows(activityFacts, activity)
    const attribution = attributeChain(
      baselineRows,
      actualRows,
      frBaseline,
      frActual,
      activityIsFamilyA(activity) ? "A" : "B",
      denominator ?? 0
    )
    return this.newResult(
      scope,
      activity,
      query,
      frActual,
      frBaseline,
      fuelLiters,
      actual.productionBcm,
      actual.productionSource,
      findings,
      attribution
    )
  }

  private totalResult(
    resultRows: FuelRatioResult[],
    facts: FactRow[],
    baselineRows: Map<Activity, CalculationRow[]>,
    actual: ReturnType<CalculationService["actual"]>,
    denominator: number | null,
    query: FuelRatioQuery,
    scope: ResultKey,
    findings: CalculationFinding[]
  ): FuelRatioResult {
    const components = Object.values(Activity).map(
      (activity) => resultRows.find((result) => result.activity === activity)?.frActual ?? null
    )
    const frActual = totalFromComponents(components)
    const frBaseline = totalFromComponents(
      Object.values(Activity).map((activity) => {
        const rows = baselineRows.get(activity) ?? []
        return activityIsFamilyA(activity) ? familyA(rows) : familyB(rows, denominator ?? 0)
      })
    )
    const allFuel = facts.reduce((sum, fact) => sum + Number(fact.fuel_liters), 0)
    const attribution = this.sumAttributions(resultRows)
    return this.newResult(
      scope,
      null,
      query,
      frActual,
      frBaseline,
      allFuel,
      actual.productionBcm,
      actual.productionSource,
      findings,
      attribution
    )
  }

  private sumAttributions(results: FuelRatioResult[]): ReturnType<typeof attributeChain> {
    const attributions = results
      .map((result) => result.attribution)
      .filter((value): value is NonNullable<ReturnType<typeof attributeChain>> => value !== null)
    if (attributions.length !== results.length || attributions.length === 0) return null
    const population = attributions.reduce((sum, value) => sum + value.population.value, 0)
    const fuelRate = attributions.reduce((sum, value) => sum + value.fuelRate.value, 0)
    const productivity = attributions.reduce((sum, value) => sum + value.productivity.value, 0)
    return {
      method: "chain_decomposition",
      order: ["population", "fuel_rate", "productivity"],
      population: { meaning: "Unit population; infrastructure performance", value: population },
      fuelRate: {
        meaning: "Fuel consumption per hour; equipment condition and age",
        value: fuelRate,
      },
      productivity: { meaning: "Productivity; contractor performance", value: productivity },
      total: population + fuelRate + productivity,
    }
  }

  private newResult(
    scope: ResultKey,
    activity: Activity | null,
    query: FuelRatioQuery,
    frActual: number | null,
    frBaseline: number | null,
    fuelLiters: number,
    productionBcm: number | null,
    productionSource: "hauling" | "loading" | null,
    findings: CalculationFinding[],
    attribution: ReturnType<typeof attributeChain>
  ): FuelRatioResult {
    return {
      activity,
      attribution,
      deviationPct:
        frActual !== null && frBaseline !== null && frBaseline !== 0
          ? ((frActual - frBaseline) / frBaseline) * 100
          : null,
      findings: [...findings],
      frActual,
      frBaseline,
      fuelLiters,
      productionBcm,
      productionSource,
      scope: {
        activity,
        contractorId: scope.contractorId,
        periodEnd: dateEnd(query.periodType, query.from, query.to),
        periodStart: query.from,
        periodType: query.periodType,
      },
      version: 0,
    }
  }

  private async coverage(dataSource: DataSource, query: FuelRatioQuery, floor: number) {
    const [row] = await dataSource.query<{ present: string }[]>(
      `SELECT COUNT(DISTINCT (b.contractor_id, b.business_date, b.shift))::text AS present
         FROM ingest_batches b
        WHERE ($1::uuid IS NULL OR b.contractor_id = $1::uuid)
          AND b.business_date BETWEEN $2::date AND $3::date
          AND b.status IN ('accepted', 'needs_review')`,
      [query.contractorId ?? null, query.from, query.to]
    )
    const activeContractors = await dataSource.query<{ id: string }[]>(
      `SELECT id::text FROM contractors
        WHERE is_active = true AND ($1::uuid IS NULL OR id = $1::uuid)
        ORDER BY id`,
      [query.contractorId ?? null]
    )
    const expected = expectedShiftSlots(
      query.from,
      query.to,
      activeContractors.map(({ id }) => id)
    ).length
    return coverage(expected, Number(row?.present ?? 0), floor)
  }

  private async settings(
    dataSource: DataSource,
    asOf: string
  ): Promise<{ coverageFloor: number; mismatchTolerance: number }> {
    const rows = await dataSource.query<{ key: string; value: unknown }[]>(
      `SELECT key, value FROM app_settings
        WHERE key IN ('coverage_floor', 'production_mismatch_tolerance')
          AND effective_from <= $1::date
          AND (effective_to IS NULL OR effective_to >= $1::date)
        ORDER BY effective_from DESC`,
      [asOf]
    )
    const value = (key: string, fallback: number): number => {
      const raw = rows.find((row) => row.key === key)?.value
      const parsed = typeof raw === "number" ? raw : Number(raw)
      return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : fallback
    }
    return {
      coverageFloor: value("coverage_floor", COVERAGE_FLOOR),
      mismatchTolerance: value("production_mismatch_tolerance", PRODUCTION_MISMATCH_TOLERANCE),
    }
  }

  private async openExceptions(dataSource: DataSource, query: FuelRatioQuery): Promise<number> {
    const [row] = await dataSource.query<{ count: string }[]>(
      `SELECT COUNT(*)::text AS count FROM ingest_exceptions e
         JOIN ingest_batches b ON b.id = e.batch_id
        WHERE e.status = 'pending'
          AND ($1::uuid IS NULL OR b.contractor_id = $1::uuid)
          AND b.business_date BETWEEN $2::date AND $3::date`,
      [query.contractorId ?? null, query.from, query.to]
    )
    return Number(row?.count ?? 0)
  }

  private async persistResults(
    dataSource: DataSource,
    results: FuelRatioResult[],
    query: FuelRatioQuery,
    scope: ResultKey,
    provenance: Provenance,
    facts: FactRow[],
    plans: PlanRow[],
    targets: TargetRow[],
    write: boolean
  ): Promise<FuelRatioResult[]> {
    const canonicalFacts = facts
      .map((fact) => ({
        activity: fact.activity,
        batchId: fact.batch_id,
        batchStatus: fact.batch_status,
        fuelLiters: fact.fuel_liters,
        id: fact.id,
        operatingHours: fact.operating_hours,
        productionBcm: fact.production_bcm,
        qtyUnits: fact.qty_units,
        source: fact.source,
        unitProfileId: fact.unit_profile_id,
        unitTypeId: fact.unit_type_id,
      }))
      .sort((left, right) => left.id.localeCompare(right.id))
    const canonicalPlans = plans
      .map((plan) => ({ ...plan }))
      .sort((left, right) =>
        `${left.plan_id}:${left.unit_type_id}`.localeCompare(
          `${right.plan_id}:${right.unit_type_id}`
        )
      )
    const canonicalTargets = targets
      .map((target) => ({ ...target }))
      .sort((left, right) => left.id.localeCompare(right.id))
    for (const result of results) {
      const hash = calculationInputsHash({
        activity: result.activity,
        denominator: provenance.denominator,
        engineVersion: ENGINE_VERSION,
        facts: canonicalFacts,
        plans: canonicalPlans,
        provenanceCoverage: provenance.coverage,
        spoVersionIds: [...provenance.spoVersionIds].sort(),
        targets: canonicalTargets,
      })
      result.version = 1
      result.findings = [
        ...new Map(result.findings.map((finding) => [finding.code, finding])).values(),
      ]
      if (!write) continue
      const parameters = [
        scope.scopeType,
        scope.contractorId,
        result.activity,
        query.periodType,
        query.from,
        result.scope.periodEnd,
      ]
      const latest = await dataSource.query<{ version: number; inputs_hash: string }[]>(
        `SELECT version, inputs_hash FROM fr_results
          WHERE scope_type = $1::scope_type_enum
            AND contractor_id IS NOT DISTINCT FROM $2::uuid
            AND activity IS NOT DISTINCT FROM $3::activity_enum
            AND period_type = $4::period_type_enum
            AND period_start = $5::date AND period_end = $6::date
          ORDER BY version DESC LIMIT 1`,
        parameters
      )
      const current = latest[0]
      if (current !== undefined && current.inputs_hash === hash) {
        result.version = current.version
        continue
      }
      result.version = (current?.version ?? 0) + 1
      await dataSource.query(
        `INSERT INTO fr_results
          (scope_type, contractor_id, activity, period_type, period_start, period_end, version,
           fr_actual, fr_baseline, deviation_pct, fuel_liters, production_bcm, production_source,
           coverage, provisional, lever_attribution, inputs_hash)
         VALUES ($1::scope_type_enum, $2::uuid, $3::activity_enum, $4::period_type_enum, $5::date, $6::date, $7,
                 $8, $9, $10, $11, $12, $13, $14::jsonb, $15, $16::jsonb, $17)`,
        [
          scope.scopeType,
          scope.contractorId,
          result.activity,
          query.periodType,
          query.from,
          result.scope.periodEnd,
          result.version,
          result.frActual,
          result.frBaseline,
          result.deviationPct,
          result.fuelLiters,
          result.productionBcm,
          result.productionSource,
          JSON.stringify(provenance.coverage),
          provenance.provisional,
          JSON.stringify({ attribution: result.attribution, findings: result.findings }),
          hash,
        ]
      )
      await this.auditService.record(dataSource, {
        action: "fr.recomputed",
        actorUserId: null,
        afterState: { inputsHash: hash, version: result.version },
        beforeState: {
          inputsHash: current?.inputs_hash ?? null,
          version: current?.version ?? null,
        },
        context: { auto: true, engineVersion: ENGINE_VERSION },
        entityId: `${scope.scopeType}:${scope.contractorId ?? "global"}:${result.activity ?? "total"}:${query.periodType}:${query.from}`,
        entityType: "fr_result",
      })
    }
    return results
  }
}

function activityIsHauling(activity: Activity): boolean {
  return activity === Activity.Hauling
}

function activityIsSupport(activity: Activity): boolean {
  return activity === Activity.Supporting || activity === Activity.Dewatering
}

function activityIsFamilyA(activity: Activity): boolean {
  return activity === Activity.Loading || activity === Activity.Hauling
}
