import {
  IsString,
  MinLength,
  IsInt,
  Min,
  IsIn,
  IsOptional,
  IsArray,
  ArrayNotEmpty,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Area } from "../order.types";
import { OrderLineDto } from "./order-line.dto";
import { IsTeleBirrNumber } from "../../common/validators/is-telebirr-number.validator";
import { IsSantim } from "../../common/validators/is-santim.validator";
import { LargeOrderRequiresPhone } from "./large-order-requires-phone.validator";

export class CreateOrderDto {
  /** Customer's full name as they provided it. */
  @ApiProperty({ example: "Abebe Kebede" })
  @IsString()
  @MinLength(2)
  customerName!: string;

  /** One of the four Addis Ababa delivery areas: Bole, Kazanchis, Piassa, or Megenagna. */
  @ApiProperty({ enum: ["Bole", "Kazanchis", "Piassa", "Megenagna"], example: "Bole" })
  @IsIn(["Bole", "Kazanchis", "Piassa", "Megenagna"])
  area!: Area;

  /** ID of the restaurant to order from. */
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  restaurantId!: number;

  /** Accepted for backward compatibility and ignored — the server computes
   *  the total from dish prices and the area fee. 24000 is 240.00 ETB. */
  @ApiPropertyOptional({ example: 65000 })
  @IsOptional()
  @IsSantim()
  totalSantim?: number;

  /**
   * TeleBirr phone number in format 09xxxxxxxx or +2519xxxxxxxx.
   * Optional until payment is required. Required for orders above
   * the large-order threshold (see LargeOrderRequiresPhone validator).
   * @example "0912345678"
   */
  @ApiPropertyOptional({ example: "0912345678" })
  @IsOptional()
  @IsTeleBirrNumber()
  @LargeOrderRequiresPhone()
  telebirrPhone?: string;

  /** Array of order lines with dish IDs and quantities. Minimum 1 item required. */
  @ApiProperty({ type: [OrderLineDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  lines!: OrderLineDto[];
}
