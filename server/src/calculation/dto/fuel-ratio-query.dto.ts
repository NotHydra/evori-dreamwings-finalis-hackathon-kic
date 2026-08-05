import { Transform } from "class-transformer"
import { IsDateString, IsEnum, IsOptional, IsUUID } from "class-validator"

import { Activity, PeriodType } from "@/database/entities/database.enums"

export class FuelRatioQueryDto {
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

  @IsOptional()
  @Transform(({ value }) => value === true || value === "true")
  legacy?: boolean
}
