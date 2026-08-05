import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from "@nestjs/common"

import { AccessTokenGuard } from "@/auth/access-token.guard"
import { AllowAuthModes, AuthMode, Capability, RequireCapabilities } from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"

import { ReadModelService } from "./read-model.service"

@Controller()
@UseGuards(AccessTokenGuard, CapabilityGuard)
@AllowAuthModes(AuthMode.Human)
export class ReadModelController {
  constructor(private readonly readModel: ReadModelService) {}

  @Get("contractors")
  @RequireCapabilities(Capability.ViewAnalytics)
  contractors() {
    return this.readModel.contractors()
  }

  @Get("batches")
  @RequireCapabilities(Capability.ViewAnalytics)
  batches(@Query("status") status?: string, @Query("contractorId") contractorId?: string) {
    return this.readModel.batches({ status, contractorId })
  }

  @Get("batches/:id")
  @RequireCapabilities(Capability.ViewAnalytics)
  batch(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.readModel.batch(id)
  }

  @Get("exceptions")
  @RequireCapabilities(Capability.ViewAnalytics)
  exceptions() {
    return this.readModel.exceptions()
  }

  @Get("aliases")
  @RequireCapabilities(Capability.ViewAnalytics)
  aliases() {
    return this.readModel.aliases()
  }

  @Get("unit-profiles")
  @RequireCapabilities(Capability.ViewAnalytics)
  profiles() {
    return this.readModel.profiles()
  }

  @Get("spo/fuel-ranges")
  @RequireCapabilities(Capability.ViewAnalytics)
  fuelRanges() {
    return this.readModel.fuelRanges()
  }

  @Get("spo/availability")
  @RequireCapabilities(Capability.ViewAnalytics)
  availability() {
    return this.readModel.availability()
  }

  @Get("plans/monthly")
  @RequireCapabilities(Capability.ViewAnalytics)
  monthlyPlans(@Query("contractorId") contractorId?: string) {
    return this.readModel.monthlyPlans(contractorId)
  }

  @Get("fuel-prices")
  @RequireCapabilities(Capability.ViewAnalytics)
  fuelPrices() {
    return this.readModel.fuelPrices()
  }

  @Get("settings")
  @RequireCapabilities(Capability.ManageUsers)
  settings() {
    return this.readModel.settings()
  }

  @Get("users")
  @RequireCapabilities(Capability.ManageUsers)
  users() {
    return this.readModel.users()
  }
}
