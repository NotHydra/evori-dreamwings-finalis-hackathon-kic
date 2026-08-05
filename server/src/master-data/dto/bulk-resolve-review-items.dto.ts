import { Type } from "class-transformer"
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID, ValidateNested } from "class-validator"

import { ResolveReviewItemDto } from "./resolve-review-item.dto"

export class BulkResolveReviewItemsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsUUID("4", { each: true })
  itemIds!: string[]

  @ValidateNested()
  @Type(() => ResolveReviewItemDto)
  decision!: ResolveReviewItemDto
}
