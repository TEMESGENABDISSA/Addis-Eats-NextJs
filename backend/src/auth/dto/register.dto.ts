import { IsEmail, IsString, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class RegisterDto {
  /** User's email address. */
  @ApiProperty({ example: "new.customer@addiseats.et" })
  @IsEmail()
  email!: string;

  /** Password - minimum 8 characters. */
  @ApiProperty({ example: "a-long-enough-password", format: "password" })
  @IsString()
  @MinLength(8)
  password!: string;
}
