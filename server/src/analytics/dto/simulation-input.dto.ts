import { Type } from "class-transformer"
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from "class-validator"

import { Activity } from "@/database/entities/database.enums"

export class PopulationOverrideDto {
  @IsUUID()
  unitTypeId!: string

  @IsInt()
  @Min(0)
  qty!: number
}

export class FuelRateOverrideDto {
  @IsUUID()
  unitTypeId!: string

  @IsNumber()
  @Min(0)
  lPerHr!: number
}

export class AvailabilityOverrideDto {
  @IsEnum(Activity)
  activity!: Activity

  @IsNumber()
  @Min(0)
  @Max(1)
  pa!: number

  @IsNumber()
  @Min(0)
  @Max(1)
  ua!: number
}

export class SimulationInputDto {
  @IsOptional()
  @IsUUID()
  contractorId?: string

  @IsOptional()
  @IsNumber()
  @Min(0.400001)
  haulDistanceKm?: number

  @IsOptional()
  @IsNumber()
  @Min(0)
  annualTargetBcm?: number

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PopulationOverrideDto)
  populationOverrides?: PopulationOverrideDto[]

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FuelRateOverrideDto)
  fuelRateOverrides?: FuelRateOverrideDto[]

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AvailabilityOverrideDto)
  availabilityOverrides?: AvailabilityOverrideDto[]
}
