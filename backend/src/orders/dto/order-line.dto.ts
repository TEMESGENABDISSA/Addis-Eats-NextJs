import { IsInt, IsPositive, Max } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class OrderLineDto {
  /** ID of the dish to order. */
  @ApiProperty({ example: 1 })
  @IsInt()
  @IsPositive()
  dishId!: number;

  /** Quantity of this dish. Maximum 20 per line. */
  @ApiProperty({ example: 2 })
  @IsInt()
  @IsPositive()
  @Max(20)
  quantity!: number;
}
