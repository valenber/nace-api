import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Invalid email format' })
  @MaxLength(255, { message: 'Email is too long' })
  email: string;

  @IsOptional()
  @IsString({ message: 'CAPTCHA token must be a string' })
  @MaxLength(2048, { message: 'CAPTCHA token is too long' })
  captchaToken?: string;
}
