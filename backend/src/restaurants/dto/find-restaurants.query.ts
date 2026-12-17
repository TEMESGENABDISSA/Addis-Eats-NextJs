import { IsOptional, IsIn, IsBoolean, IsInt, Min, Max, Matches } from "class-validator";
import { Type } from "class-transformer";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { AREAS, Area } from "../restaurant.types";

export class FindRestaurantsQuery {
  @ApiPropertyOptional({ enum: AREAS, example: "Bole" })
  @IsOptional()
  @IsIn(AREAS)
  area?: Area;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isOpen?: boolean;

  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 20;

  @ApiPropertyOptional({ example: 0, minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;

  @ApiPropertyOptional({
    example: "name",
    description: "Field to sort by; prefix with - for descending (name, area).",
  })
  @IsOptional()
  @Matches(/^(-)?(name|area)$/)
  sort: string = "name";
}
