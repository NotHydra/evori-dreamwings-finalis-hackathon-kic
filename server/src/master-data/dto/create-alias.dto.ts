import { IsString, Length } from "class-validator"

export class CreateAliasDto {
  @IsString()
  @Length(1, 160)
  rawName!: string
}
