import { IsString, IsInt, Min, IsOptional, Length } from "class-validator";

export class UpdateDishDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  /** Price in whole santim. 24000 is 240.00 ETB. */
  @IsOptional()
  @IsInt()
  @Min(1)
  priceSantim?: number;
}
