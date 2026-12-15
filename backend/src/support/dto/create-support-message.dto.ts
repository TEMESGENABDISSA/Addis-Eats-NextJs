import { IsString, IsNotEmpty, MaxLength } from "class-validator";

export class CreateSupportMessageDto {
  /** The customer's message, verbatim. Personal data is stripped before it reaches the model. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  text!: string;
}
