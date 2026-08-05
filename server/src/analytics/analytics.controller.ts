import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common"

import { AccessTokenGuard } from "@/auth/access-token.guard"
import { AllowAuthModes, AuthMode, Capability, RequireCapabilities } from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"

import { AnalyticsService } from "./analytics.service"
import { AnalyticsQueryDto, ForecastQueryDto, GapSolverQueryDto } from "./dto/analytics-query.dto"
import { SimulationInputDto } from "./dto/simulation-input.dto"

function analyticalData<T>(data: T, provenance: unknown): T & { __provenance: unknown } {
  return Object.assign(data as object, { __provenance: provenance }) as T & {
    __provenance: unknown
  }
}

@Controller()
@UseGuards(AccessTokenGuard, CapabilityGuard)
@AllowAuthModes(AuthMode.Human)
@RequireCapabilities(Capability.ViewAnalytics)
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get("dashboard/summary")
  async dashboard(@Query() query: AnalyticsQueryDto) {
    const result = await this.analytics.dashboard(query)
    return analyticalData(result.data, result.provenance)
  }

  @Get("forecast")
  async forecast(@Query() query: ForecastQueryDto) {
    const result = await this.analytics.forecast(query)
    return analyticalData(result.data, result.provenance)
  }

  @Get("emission")
  async emission(@Query() query: AnalyticsQueryDto) {
    const result = await this.analytics.emission(query)
    return analyticalData(result.data, result.provenance)
  }

  @Get("cost")
  async cost(@Query() query: AnalyticsQueryDto) {
    const result = await this.analytics.cost(query)
    return analyticalData(result.data, result.provenance)
  }

  @Post("simulate")
  async simulate(@Body() input: SimulationInputDto) {
    const result = await this.analytics.simulate(input)
    return analyticalData(result.data, result.provenance)
  }

  @Get("gap-solver")
  async gapSolver(@Query() query: GapSolverQueryDto) {
    const result = await this.analytics.gapSolver(query.contractorId, query.targetPeriod)
    return analyticalData(result.data, result.provenance)
  }

  @Get("reports/fuel-claim")
  async fuelClaim(@Query() query: AnalyticsQueryDto) {
    const result = await this.analytics.fuelClaim(query)
    return analyticalData(result.data, result.provenance)
  }
}
