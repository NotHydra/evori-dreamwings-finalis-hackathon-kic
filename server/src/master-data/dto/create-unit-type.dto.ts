import { Type } from "class-transformer"
import { IsEnum, IsNumber, IsOptional, IsString, Length, Min } from "class-validator"

import { Activity } from "@/database/entities/database.enums"

export class CreateUnitTypeDto {
  @IsString()
  @Length(1, 80)
  code!: string

  @IsString()
  @Length(1, 160)
  displayName!: string

  @IsEnum(Activity)
  activity!: Activity

  @IsString()
  @Length(1, 120)
  itemClass!: string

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
