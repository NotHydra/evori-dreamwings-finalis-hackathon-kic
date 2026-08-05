import { Type } from "class-transformer"
import {
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from "class-validator"

import { Activity } from "@/database/entities/database.enums"

export enum ReviewDecision {
  Merge = "merge",
  Create = "create",
  Split = "split",
  Dismiss = "dismiss",
}

export class ReviewUnitTypeInputDto {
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
  flowM3PerHr?: number
}

export class ReviewProfileInputDto {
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
}

export class ResolveReviewItemDto {
  @IsEnum(ReviewDecision)
  decision!: ReviewDecision

  @IsUUID()
  @IsOptional()
  unitTypeId?: string

  @IsObject()
  @ValidateNested()
  @Type(() => ReviewUnitTypeInputDto)
  @IsOptional()
  newUnitType?: ReviewUnitTypeInputDto

  @IsObject()
  @ValidateNested()
  @Type(() => ReviewProfileInputDto)
  @IsOptional()
  profile?: ReviewProfileInputDto
}
