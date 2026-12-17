import { IsInt, Min } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class WatchOrderDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  orderId!: number;
}
