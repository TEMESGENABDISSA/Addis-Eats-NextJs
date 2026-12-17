import { IsIn } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { OrderStatus } from "../order.types";

export class UpdateStatusDto {
  /** Target status — must be a legal transition from the current one
   *  (see DESIGN.md §2). courier/restaurant/staff only. */
  @ApiProperty({
    enum: ["PENDING", "PREPARING", "ON_THE_WAY", "DELIVERED", "CANCELLED"],
    example: "PREPARING",
  })
  @IsIn(["PENDING", "PREPARING", "ON_THE_WAY", "DELIVERED", "CANCELLED"])
  status!: OrderStatus;
}
