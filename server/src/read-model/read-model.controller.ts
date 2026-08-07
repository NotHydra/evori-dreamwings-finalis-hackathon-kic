import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common"

import { AccessTokenGuard } from "@/auth/access-token.guard"
import type { AuthenticatedRequest } from "@/auth/auth-request"
import { AllowAuthModes, AuthMode, Capability, RequireCapabilities } from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"
import type { RequestWithId } from "@/common/http/request-with-id"

import {
  AuditEventQueryDto,
  AvailabilityInputDto,
  ContractorInputDto,
  ContractorUpdateDto,
  ExceptionDecisionDto,
  ExportAuditInputDto,
  FuelPriceInputDto,
  FuelRangeInputDto,
  MonthlyPlanInputDto,
  PlanUnitInputDto,
  ProductionTargetInputDto,
  ProductivityInputDto,
  SettingInputDto,
  UserInputDto,
  UserUpdateDto,
} from "./admin-data.dto"
import { AdminDataService } from "./admin-data.service"
import { ReadModelService } from "./read-model.service"

function auditContext(request: RequestWithId) {
  return {
    ip: request.ip || null,
    requestId: request.requestId,
    userAgent: request.get("user-agent") ?? null,
  }
}

@Controller()
@UseGuards(AccessTokenGuard, CapabilityGuard)
@AllowAuthModes(AuthMode.Human)
export class ReadModelController {
  constructor(
    private readonly readModel: ReadModelService,
    private readonly adminData: AdminDataService
  ) {}

  @Get("contractors")
  @RequireCapabilities(Capability.ViewAnalytics)
  contractors(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.contractors(
      Number(page ?? 1),
      Math.min(Number(pageSize ?? 50), 200),
      sort
    )
  }

  @Post("contractors")
  @RequireCapabilities(Capability.ManageMasterData)
  createContractor(@Body() body: ContractorInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.createContractor(body, request.authUser.id, auditContext(request))
  }

  @Get("contractors/:id")
  @RequireCapabilities(Capability.ViewAnalytics)
  contractor(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.readModel.contractor(id)
  }

  @Patch("contractors/:id")
  @RequireCapabilities(Capability.ManageMasterData)
  updateContractor(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: ContractorUpdateDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.adminData.updateContractor(id, body, request.authUser.id, auditContext(request))
  }

  @Get("batches")
  @RequireCapabilities(Capability.ViewAnalytics)
  batches(
    @Query("status") status?: string,
    @Query("contractorId") contractorId?: string,
    @Query("missingOnly") missingOnly?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.batches({
      contractorId,
      missingOnly: missingOnly === "true",
      page: Number(page ?? 1),
      pageSize: Math.min(Number(pageSize ?? 50), 200),
      sort,
      status,
    })
  }

  @Get("batches/:id")
  @RequireCapabilities(Capability.ViewAnalytics)
  batch(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.readModel.batch(id)
  }

  @Get("batches/:id/rows")
  @RequireCapabilities(Capability.ViewAnalytics)
  batchRows(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.batchRows(
      id,
      Number(page ?? 1),
      Math.min(Number(pageSize ?? 50), 200),
      sort
    )
  }

  @Get("exceptions")
  @RequireCapabilities(Capability.ViewAnalytics)
  exceptions(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("status") status?: string,
    @Query("severity") severity?: string,
    @Query("contractorId") contractorId?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.exceptions({
      contractorId,
      page: Number(page ?? 1),
      pageSize: Math.min(Number(pageSize ?? 50), 200),
      severity,
      status,
      sort,
    })
  }

  @Patch("exceptions/:id")
  @RequireCapabilities(Capability.ReviewExceptions)
  decideException(
    @Param("id") id: string,
    @Body() body: ExceptionDecisionDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.adminData.decideException(id, body, request.authUser.id, auditContext(request))
  }

  @Get("aliases")
  @RequireCapabilities(Capability.ViewAnalytics)
  aliases(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.aliases(Number(page ?? 1), Math.min(Number(pageSize ?? 50), 200), sort)
  }

  @Get("unit-profiles")
  @RequireCapabilities(Capability.ViewAnalytics)
  profiles(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.profiles(Number(page ?? 1), Math.min(Number(pageSize ?? 50), 200), sort)
  }

  @Get("spo/fuel-ranges")
  @RequireCapabilities(Capability.ViewAnalytics)
  fuelRanges(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string,
    @Query("search") search?: string
  ) {
    return this.readModel.fuelRanges(
      Number(page ?? 1),
      Math.min(Number(pageSize ?? 50), 200),
      sort,
      search
    )
  }

  @Put("spo/fuel-ranges")
  @RequireCapabilities(Capability.ManageSpo)
  putFuelRange(@Body() body: FuelRangeInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.putFuelRange(body, request.authUser.id, auditContext(request))
  }

  @Get("spo/availability")
  @RequireCapabilities(Capability.ViewAnalytics)
  availability(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.availability(
      Number(page ?? 1),
      Math.min(Number(pageSize ?? 50), 200),
      sort
    )
  }

  @Put("spo/availability")
  @RequireCapabilities(Capability.ManageSpo)
  putAvailability(@Body() body: AvailabilityInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.putAvailability(body, request.authUser.id, auditContext(request))
  }

  @Get("spo/productivity")
  @RequireCapabilities(Capability.ViewAnalytics)
  productivity(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.productivity(
      Number(page ?? 1),
      Math.min(Number(pageSize ?? 50), 200),
      sort
    )
  }

  @Put("spo/productivity")
  @RequireCapabilities(Capability.ManageSpo)
  putProductivity(@Body() body: ProductivityInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.putProductivity(body, request.authUser.id, auditContext(request))
  }

  @Get("plans/monthly")
  @RequireCapabilities(Capability.ViewAnalytics)
  monthlyPlans(
    @Query("contractorId") contractorId?: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.monthlyPlans(
      contractorId,
      Number(page ?? 1),
      Math.min(Number(pageSize ?? 50), 200),
      sort
    )
  }

  @Post("plans/monthly")
  @RequireCapabilities(Capability.ManagePlans)
  createPlan(@Body() body: MonthlyPlanInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.createPlan(body, request.authUser.id, auditContext(request))
  }

  @Get("plans/monthly/:id")
  @RequireCapabilities(Capability.ViewAnalytics)
  monthlyPlan(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.readModel.monthlyPlan(id)
  }

  @Put("plans/monthly/:id")
  @RequireCapabilities(Capability.ManagePlans)
  updatePlan(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: MonthlyPlanInputDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.adminData.updatePlan(id, body, request.authUser.id, auditContext(request))
  }

  @Get("plans/monthly/:id/units")
  @RequireCapabilities(Capability.ViewAnalytics)
  monthlyPlanUnits(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.monthlyPlanUnits(
      id,
      Number(page ?? 1),
      Math.min(Number(pageSize ?? 50), 200),
      sort
    )
  }

  @Put("plans/monthly/:id/units")
  @RequireCapabilities(Capability.ManagePlans)
  replacePlanUnits(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: PlanUnitInputDto[],
    @Req() request: AuthenticatedRequest
  ) {
    return this.adminData.replacePlanUnits(id, body, request.authUser.id, auditContext(request))
  }

  @Get("production-targets")
  @RequireCapabilities(Capability.ViewAnalytics)
  productionTargets(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.productionTargets(
      Number(page ?? 1),
      Math.min(Number(pageSize ?? 50), 200),
      sort
    )
  }

  @Put("production-targets")
  @RequireCapabilities(Capability.ManagePlans)
  putProductionTarget(
    @Body() body: ProductionTargetInputDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.adminData.putTarget(body, request.authUser.id, auditContext(request))
  }

  @Get("fuel-prices")
  @RequireCapabilities(Capability.ViewAnalytics)
  fuelPrices(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.fuelPrices(Number(page ?? 1), Math.min(Number(pageSize ?? 50), 200), sort)
  }

  @Post("fuel-prices")
  @RequireCapabilities(Capability.ManagePlans)
  addFuelPrice(@Body() body: FuelPriceInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.addFuelPrice(body, request.authUser.id, auditContext(request))
  }

  @Get("settings")
  @RequireCapabilities(Capability.ManageUsers)
  settings(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.settings(Number(page ?? 1), Math.min(Number(pageSize ?? 50), 200), sort)
  }

  @Put("settings")
  @RequireCapabilities(Capability.ManageUsers)
  putSetting(@Body() body: SettingInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.putSetting(body, request.authUser.id, auditContext(request))
  }

  @Get("users")
  @RequireCapabilities(Capability.ManageUsers)
  users(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("sort") sort?: string
  ) {
    return this.readModel.users(Number(page ?? 1), Math.min(Number(pageSize ?? 50), 200), sort)
  }

  @Post("users")
  @RequireCapabilities(Capability.ManageUsers)
  createUser(@Body() body: UserInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.createUser(body, request.authUser.id, auditContext(request))
  }

  @Patch("users/:id")
  @RequireCapabilities(Capability.ManageUsers)
  updateUser(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: UserUpdateDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.adminData.updateUser(id, body, request.authUser.id, auditContext(request))
  }

  @Get("audit-events")
  @RequireCapabilities(Capability.ManageUsers)
  auditEvents(@Query() query: AuditEventQueryDto) {
    return this.adminData.auditEvents(query)
  }

  @Post("audit-events/export")
  @RequireCapabilities(Capability.ViewAnalytics)
  recordExport(@Body() body: ExportAuditInputDto, @Req() request: AuthenticatedRequest) {
    return this.adminData.recordExport(body, request.authUser.id, auditContext(request))
  }
}
