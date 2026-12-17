import { IsOptional, IsIn, IsInt, Min, Max, Matches } from "class-validator";
import { Type } from "class-transformer";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { Area } from "../order.types";
import { OrderStatus } from "../order.types";

export class FindOrdersQuery {
  @ApiPropertyOptional({
    enum: ["PENDING", "PREPARING", "ON_THE_WAY", "DELIVERED", "CANCELLED"],
    example: "PREPARING",
  })
  @IsOptional()
  @IsIn(["PENDING", "PREPARING", "ON_THE_WAY", "DELIVERED", "CANCELLED"])
  status?: OrderStatus;

  @ApiPropertyOptional({ enum: ["Bole", "Kazanchis", "Piassa", "Megenagna"], example: "Bole" })
  @IsOptional()
  @IsIn(["Bole", "Kazanchis", "Piassa", "Megenagna"])
  area?: Area;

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
    example: "customerName",
    description: "Field to sort by; prefix with - for descending (customerName, status, area).",
  })
  @IsOptional()
  @Matches(/^(-)?(customerName|status|area)$/)
  sort: string = "customerName";
}
