import { Type } from "class-transformer"
import { IsBoolean, IsInt, IsOptional, Max, Min } from "class-validator"

export class ListNotificationsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize = 50

  @IsBoolean()
  @IsOptional()
  unreadOnly = false
}
