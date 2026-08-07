import { Type } from "class-transformer"
import {
  ArrayMinSize,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator"

import { Shift } from "@/database/entities/database.enums"

export class IngestRowDto {
  @IsOptional()
  hour!: number

  @IsOptional()
  unitType!: string

  @IsOptional()
  assetId?: string | null

  @IsOptional()
  qtyUnits?: number

  @IsOptional()
  operatingHours?: number

  @IsOptional()
  fuelLiters?: number

  @IsOptional()
  productionBcm?: number | null

  @IsOptional()
  ritCount?: number | null

  @IsOptional()
  shortfallReason?: string | null

  @IsOptional()
  notes?: string | null
}

export class IngestPayloadDto {
  @IsString()
  @IsNotEmpty()
  contractorCode!: string

  @IsDateString()
  businessDate!: string

  @IsEnum(Shift)
  shift!: Shift

  @ValidateNested({ each: true })
  @Type(() => IngestRowDto)
  @ArrayMinSize(1)
  rows!: IngestRowDto[]
}
