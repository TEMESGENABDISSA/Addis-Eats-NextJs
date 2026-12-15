import { IsInt, Min } from "class-validator";

export class WatchOrderDto {
  @IsInt()
  @Min(1)
  orderId!: number;
}
