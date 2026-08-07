import { Controller, Get, Query, UseGuards } from "@nestjs/common"

import { AccessTokenGuard } from "@/auth/access-token.guard"
import { AllowAuthModes, AuthMode, Capability, RequireCapabilities } from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"
import { PeriodType } from "@/database/entities/database.enums"

import { CalculationService } from "./calculation.service"
import { FuelRatioQueryDto } from "./dto/fuel-ratio-query.dto"

function defaultDates(query: FuelRatioQueryDto): { from: string; to: string } {
  const from = query.from ?? new Date().toISOString().slice(0, 10)
  return { from, to: query.to ?? from }
}

function analyticalData<T>(data: T, provenance: unknown): T & { __provenance: unknown } {
  return Object.assign(data as object, { __provenance: provenance }) as T & {
    __provenance: unknown
  }
}

@Controller("fuel-ratio")
@UseGuards(AccessTokenGuard, CapabilityGuard)
@AllowAuthModes(AuthMode.Human)
@RequireCapabilities(Capability.ViewAnalytics)
export class CalculationController {
  constructor(private readonly calculation: CalculationService) {}

  @Get()
  async fuelRatio(@Query() query: FuelRatioQueryDto) {
    const dates = defaultDates(query)
    const snapshot = await this.calculation.calculate({
      activity: query.activity,
      contractorId: query.contractorId,
      from: dates.from,
      legacyDenominator: query.legacy,
      periodType: query.periodType ?? PeriodType.Month,
      to: dates.to,
    })
    return snapshot.result === null
      ? analyticalData({ result: null }, snapshot.provenance)
      : analyticalData(snapshot.result, snapshot.provenance)
  }

  @Get("breakdown")
  async breakdown(@Query() query: FuelRatioQueryDto) {
    const dates = defaultDates(query)
    const snapshot = await this.calculation.calculate({
      activity: query.activity,
      contractorId: query.contractorId,
      from: dates.from,
      legacyDenominator: query.legacy,
      periodType: query.periodType ?? PeriodType.Month,
      to: dates.to,
    })
    return analyticalData(
      {
        items: snapshot.results.filter((result) => result.activity !== null),
        byUnitType: [],
        total: snapshot.result,
      },
      snapshot.provenance
    )
  }

  @Get("deviation")
  async deviation(@Query() query: FuelRatioQueryDto) {
    const dates = defaultDates(query)
    const snapshot = await this.calculation.calculate({
      activity: query.activity,
      contractorId: query.contractorId,
      from: dates.from,
      legacyDenominator: query.legacy,
      periodType: query.periodType ?? PeriodType.Month,
      to: dates.to,
    })
    return analyticalData(
      {
        attribution: snapshot.result?.attribution ?? null,
        deviationPct: snapshot.result?.deviationPct ?? null,
      },
      snapshot.provenance
    )
  }
}
