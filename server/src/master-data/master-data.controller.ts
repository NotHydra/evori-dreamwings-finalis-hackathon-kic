import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common"

import { AccessTokenGuard } from "@/auth/access-token.guard"
import type { AuthenticatedRequest } from "@/auth/auth-request"
import { AllowAuthModes, AuthMode, Capability, RequireCapabilities } from "@/auth/authz"
import { CapabilityGuard } from "@/auth/capability.guard"
import type { RequestWithId } from "@/common/http/request-with-id"

import { CreateAliasDto } from "./dto/create-alias.dto"
import { CreateUnitProfileDto } from "./dto/create-unit-profile.dto"
import { CreateUnitTypeDto } from "./dto/create-unit-type.dto"
import { ListUnitTypesDto } from "./dto/list-unit-types.dto"
import { UpdateUnitTypeDto } from "./dto/update-unit-type.dto"
import { MasterDataService } from "./master-data.service"

function auditContext(request: RequestWithId) {
  return {
    ip: request.ip || null,
    requestId: request.requestId,
    userAgent: request.get("user-agent") ?? null,
  }
}

@Controller("unit-types")
@UseGuards(AccessTokenGuard, CapabilityGuard)
export class MasterDataController {
  constructor(private readonly masterData: MasterDataService) {}

  @Get()
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ViewAnalytics)
  list(@Query() query: ListUnitTypesDto) {
    return this.masterData.listUnitTypes(
      query.page,
      query.pageSize,
      query.activity,
      query.search,
      query.sort
    )
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ManageMasterData)
  create(@Body() body: CreateUnitTypeDto, @Req() request: AuthenticatedRequest) {
    return this.masterData.createUnitType(body, request.authUser.id, auditContext(request))
  }

  @Get(":id")
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ViewAnalytics)
  get(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.masterData.getUnitType(id)
  }

  @Patch(":id")
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ManageMasterData)
  update(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: UpdateUnitTypeDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.masterData.updateUnitType(id, body, request.authUser.id, auditContext(request))
  }

  @Get(":id/aliases")
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ViewAnalytics)
  listAliases(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.masterData.listAliases(id)
  }

  @Post(":id/aliases")
  @HttpCode(HttpStatus.CREATED)
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ManageMasterData)
  alias(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: CreateAliasDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.masterData.createAlias(id, body.rawName, request.authUser.id, auditContext(request))
  }

  @Get(":id/profiles")
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ViewAnalytics)
  profiles(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.masterData.listProfiles(id)
  }

  @Post(":id/profiles")
  @HttpCode(HttpStatus.CREATED)
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ManageMasterData)
  profile(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() body: CreateUnitProfileDto,
    @Req() request: AuthenticatedRequest
  ) {
    return this.masterData.createProfile(id, body, request.authUser.id, auditContext(request))
  }
}

@Controller("aliases")
@UseGuards(AccessTokenGuard, CapabilityGuard)
export class AliasController {
  constructor(private readonly masterData: MasterDataService) {}

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @AllowAuthModes(AuthMode.Human)
  @RequireCapabilities(Capability.ManageMasterData)
  async delete(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Req() request: AuthenticatedRequest
  ): Promise<void> {
    await this.masterData.deleteAlias(id, request.authUser.id, auditContext(request))
  }
}
