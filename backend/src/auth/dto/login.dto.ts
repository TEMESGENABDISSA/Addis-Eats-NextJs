import { IsEmail, IsString, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class LoginDto {
  /** User's email address. */
  @ApiProperty({ example: "customer@addiseats.et" })
  @IsEmail()
  email!: string;

  /** User's password. */
  @ApiProperty({ example: "password123", format: "password" })
  @IsString()
  @MinLength(8)
  password!: string;
}
