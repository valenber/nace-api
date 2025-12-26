import {
  IsString,
  MaxLength,
  MinLength,
  IsOptional,
  IsIn,
  IsArray,
  ArrayMinSize,
  IsUrl,
} from 'class-validator';

export class CreateApiKeyDto {
  @IsString({ message: 'Name must be a string' })
  @MinLength(1, { message: 'Name is required' })
  @MaxLength(100, { message: 'Name is too long' })
  name: string;

  @IsOptional()
  @IsIn(['secret', 'public'], {
    message: 'Key type must be either "secret" or "public"',
  })
  keyType?: 'secret' | 'public';

  @IsOptional()
  @IsArray({ message: 'Allowed origins must be an array' })
  @ArrayMinSize(1, {
    message: 'At least one allowed origin is required for public keys',
  })
  @IsString({ each: true, message: 'Each origin must be a string' })
  allowedOrigins?: string[];
}
