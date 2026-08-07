import { Type } from "class-transformer"
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsDefined,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from "class-validator"

import { Activity, UserRole } from "@/database/entities/database.enums"

export class ContractorInputDto {
  @IsString()
  @Length(1, 80)
  code!: string

  @IsString()
  @Length(1, 160)
  name!: string

  @IsBoolean()
  @IsOptional()
  isActive?: boolean
}

export class ContractorUpdateDto {
  @IsString()
  @Length(1, 160)
  @IsOptional()
  name?: string

  @IsBoolean()
  @IsOptional()
  isActive?: boolean
}

export class FuelRangeInputDto {
  @IsUUID()
  unitTypeId!: string

  @Type(() => Number)
  @IsNumber()
  lowLPerHr!: number

  @Type(() => Number)
  @IsNumber()
  midLPerHr!: number

  @Type(() => Number)
  @IsNumber()
  highLPerHr!: number

  @IsDateString()
  effectiveFrom!: string

  @IsString()
  @IsOptional()
  sourceNote?: string
}

export class AvailabilityInputDto {
  @IsEnum(Activity)
  activity!: Activity

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  pa!: number

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  ua!: number

  @IsDateString()
  effectiveFrom!: string
}

export class ProductivityInputDto {
  @IsUUID()
  unitTypeId!: string

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  bcmPerHour!: number

  @IsDateString()
  effectiveFrom!: string
}

export class PlanUnitInputDto {
  @IsUUID()
  unitTypeId!: string

  @Type(() => Number)
  @IsInt()
  @Min(0)
  plannedQty!: number
}

export class MonthlyPlanInputDto {
  @IsUUID()
  contractorId!: string

  @Type(() => Number)
  @IsInt()
  year!: number

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  obTargetBcm!: number

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  haulDistanceKm!: number

  @IsOptional()
  units?: PlanUnitInputDto[]
}

export class ProductionTargetInputDto {
  @Type(() => Number)
  @IsInt()
  year!: number

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  targetBcm!: number
}

export class FuelPriceInputDto {
  @IsUUID()
  @IsOptional()
  contractorId?: string

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  priceIdrPerLiter!: number

  @IsDateString()
  effectiveFrom!: string

  @IsString()
  @IsOptional()
  sourceNote?: string
}

export class SettingInputDto {
  @IsString()
  @Length(1, 160)
  key!: string

  @IsDefined()
  value!: unknown

  @IsDateString()
  @IsOptional()
  effectiveFrom?: string

  @IsString()
  @IsOptional()
  sourceNote?: string
}

export class UserInputDto {
  @IsEmail()
  email!: string

  @IsString()
  @Length(12, 200)
  password!: string

  @IsString()
  @Length(1, 160)
  fullName!: string

  @IsEnum(UserRole)
  role!: UserRole
}

export class UserUpdateDto {
  @IsEmail()
  @IsOptional()
  email?: string

  @IsString()
  @Length(12, 200)
  @IsOptional()
  password?: string

  @IsString()
  @Length(1, 160)
  @IsOptional()
  fullName?: string

  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole

  @IsBoolean()
  @IsOptional()
  isActive?: boolean
}

export class ExceptionDecisionDto {
  @IsEnum(["acknowledge", "dismiss"] as const)
  decision!: "acknowledge" | "dismiss"
}

export class AuditEventQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize = 50

  @IsString()
  @IsOptional()
  entityType?: string

  @IsString()
  @IsOptional()
  entityId?: string

  @IsUUID()
  @IsOptional()
  actorUserId?: string

  @IsDateString()
  @IsOptional()
  from?: string

  @IsDateString()
  @IsOptional()
  to?: string

  @IsString()
  @IsOptional()
  sort?: string
}

export class ExportAuditInputDto {
  @IsIn(["csv", "xlsx", "pdf"])
  format!: "csv" | "xlsx" | "pdf"

  @IsString()
  @Length(1, 160)
  scope!: string

  @IsString()
  @Length(1, 80)
  period!: string

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  denominator?: number | null

  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  coverage?: number | null

  @IsBoolean()
  provisional!: boolean

  @IsArray()
  @IsString({ each: true })
  versions!: string[]
}
