import { IsBoolean, IsEnum, IsOptional, IsString, Matches } from "class-validator"

import type { InsightLayer } from "../insight.types"

export class GenerateInsightDto {
  @IsEnum(["batch", "period", "record"])
  layer!: InsightLayer

  @IsString()
  @Matches(/^(batch|period|record):[^\s]+$/)
  scopeRef!: string

  @IsBoolean()
  @IsOptional()
  force = false
}
