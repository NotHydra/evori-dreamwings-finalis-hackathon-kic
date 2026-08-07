import { Type } from "class-transformer"
import { IsDateString, IsEnum, IsInt, IsOptional, IsUUID, Matches, Max, Min } from "class-validator"

import { Activity, PeriodType } from "@/database/entities/database.enums"

export enum AnalyticsMetric {
  FuelLiters = "fuel_liters",
  EmissionKg = "emission_kg",
  CostIdr = "cost_idr",
}

export enum ForecastQueryMethod {
  Classic = "classic",
  Ml = "ml",
}

export class AnalyticsQueryDto {
  @IsOptional()
  @IsUUID()
  contractorId?: string

  @IsOptional()
  @IsEnum(Activity)
  activity?: Activity

  @IsOptional()
  @IsEnum(PeriodType)
  periodType?: PeriodType

  @IsOptional()
  @IsDateString()
  from?: string

  @IsOptional()
  @IsDateString()
  to?: string
}

export class ForecastQueryDto extends AnalyticsQueryDto {
  @IsEnum(AnalyticsMetric)
  metric!: AnalyticsMetric

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(180)
  horizonDays = 30

  @IsOptional()
  @IsEnum(ForecastQueryMethod)
  method = ForecastQueryMethod.Classic
}

export class GapSolverQueryDto {
  @IsOptional()
  @IsUUID()
  contractorId?: string

  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  targetPeriod!: string
}
