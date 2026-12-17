import { IsString, IsNotEmpty, MaxLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateSupportMessageDto {
  /** The customer's message, verbatim. Personal data is stripped before it reaches the model. */
  @ApiProperty({ example: "My order never arrived and nobody answers the phone." })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  text!: string;
}
