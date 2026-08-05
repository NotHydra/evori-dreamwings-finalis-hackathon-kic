import { Type } from "class-transformer"
import {
  ArrayMinSize,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from "class-validator"

import { Shift } from "@/database/entities/database.enums"

export class IngestRowDto {
  @IsInt()
  @Min(0)
  @Max(23)
  hour!: number

  @IsString()
  @IsNotEmpty()
  unitType!: string

  @IsOptional()
  @IsString()
  assetId?: string | null

  @IsOptional()
  @IsInt()
  qtyUnits?: number

  @IsOptional()
  @IsNumber()
  operatingHours?: number

  @IsOptional()
  @IsNumber()
  fuelLiters?: number

  @IsOptional()
  @IsNumber()
  productionBcm?: number | null

  @IsOptional()
  @IsInt()
  ritCount?: number | null

  @IsOptional()
  @IsString()
  shortfallReason?: string | null

  @IsOptional()
  @IsString()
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
