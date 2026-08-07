import { Type } from "class-transformer"
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from "class-validator"

import { ReviewStatus } from "@/database/entities/database.enums"

export class ListReviewItemsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize = 50

  @IsEnum(ReviewStatus)
  status = ReviewStatus.Pending

  @IsString()
  @IsOptional()
  sort?: string
}
