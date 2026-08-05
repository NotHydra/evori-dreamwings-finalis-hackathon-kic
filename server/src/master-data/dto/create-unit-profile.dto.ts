import { Type } from "class-transformer"
import { IsNumber, IsOptional, IsString, Length, Max, Min } from "class-validator"

export class CreateUnitProfileDto {
  @IsString()
  @Length(1, 80)
  code!: string

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(1)
  @IsOptional()
  pa?: number

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(1)
  @IsOptional()
  ua?: number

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
