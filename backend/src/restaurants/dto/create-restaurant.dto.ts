import { IsString, IsIn, IsBoolean, IsOptional, Length } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { AREAS } from "../restaurant.types";

export class CreateRestaurantDto {
  /** Name of the restaurant. */
  @ApiProperty({ example: "Yod Abyssinia" })
  @IsString()
  @Length(2, 80)
  name!: string;

  /** One of the four Addis Ababa delivery areas. */
  @ApiProperty({ enum: AREAS, example: "Bole" })
  @IsIn(AREAS)
  area!: (typeof AREAS)[number];

  /** Whether the restaurant is currently open for orders. */
  @ApiPropertyOptional({ example: true })
  @IsBoolean()
  @IsOptional()
  isOpen?: boolean;
}
