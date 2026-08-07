import { Type } from "class-transformer"
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from "class-validator"

import type { InsightLayer } from "../insight.types"

export class ListInsightsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize = 50

  @IsEnum(["batch", "period", "record"])
  @IsOptional()
  layer?: InsightLayer

  @IsString()
  @IsOptional()
  scopeRef?: string

  @IsString()
  @IsOptional()
  sort?: string
}
