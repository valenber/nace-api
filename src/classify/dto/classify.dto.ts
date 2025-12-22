import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ClassifyDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  @MaxLength(256)
  @Transform(({ value }: { value: string }) => value.trim())
  text: string;
}
