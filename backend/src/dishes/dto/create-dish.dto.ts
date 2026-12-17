import { IsString, IsInt, Min } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateDishDto {
  /** Name of the dish. */
  @ApiProperty({ example: "Doro Wat" })
  @IsString()
  name!: string;

  /** Price in whole santim. 24000 is 240.00 ETB. */
  @ApiProperty({ example: 32000 })
  @IsInt()
  @Min(1)
  priceSantim!: number;

  /** ID of the restaurant this dish belongs to. */
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  restaurantId!: number;
}
