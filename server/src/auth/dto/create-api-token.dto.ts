import { IsString, IsUUID, Length } from "class-validator"

export class CreateApiTokenDto {
  @IsUUID()
  contractorId!: string

  @IsString()
  @Length(1, 120)
  name!: string
}
