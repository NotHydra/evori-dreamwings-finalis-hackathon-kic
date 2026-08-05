import { Type } from "class-transformer"
import { IsEnum, IsNumber, IsOptional, IsString, Length, Min } from "class-validator"

import { Activity } from "@/database/entities/database.enums"

export class UpdateUnitTypeDto {
  @IsString()
  @Length(1, 160)
  @IsOptional()
  displayName?: string

  @IsEnum(Activity)
  @IsOptional()
  activity?: Activity

  @IsString()
  @Length(1, 120)
  @IsOptional()
  itemClass?: string

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  payloadBcm?: number

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  flowM3PerHr?: number

  @IsString()
  @Length(1, 500)
  @IsOptional()
  notes?: string
}
