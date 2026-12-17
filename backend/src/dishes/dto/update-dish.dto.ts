import { IsString, IsInt, Min, IsOptional, Length } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class UpdateDishDto {
  @ApiPropertyOptional({ example: "Doro Wat" })
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  /** Price in whole santim. 24000 is 240.00 ETB. */
  @ApiPropertyOptional({ example: 32000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  priceSantim?: number;
}
