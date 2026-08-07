import { Type } from "class-transformer"
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from "class-validator"

import { Activity } from "@/database/entities/database.enums"

export class ListUnitTypesDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize = 50

  @IsEnum(Activity)
  @IsOptional()
  activity?: Activity

  @IsString()
  @IsOptional()
  search?: string

  @IsString()
  @IsOptional()
  sort?: string
}
