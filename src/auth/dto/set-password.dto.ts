import { IsString, MinLength, MaxLength } from 'class-validator';

export class SetPasswordDto {
  @IsString({ message: 'Token must be a string' })
  token: string;

  @IsString({ message: 'Password must be a string' })
  @MinLength(12, { message: 'Password must be at least 12 characters' })
  @MaxLength(128, { message: 'Password is too long' })
  password: string;
}
