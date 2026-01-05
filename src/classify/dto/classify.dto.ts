import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ClassifyResult } from '../classify.service';

export const SUPPORTED_LANGUAGES = [
  'bg',
  'cs',
  'da',
  'de',
  'el',
  'en',
  'es',
  'et',
  'fi',
  'fr',
  'ga',
  'hr',
  'hu',
  'it',
  'lt',
  'lv',
  'mt',
  'nl',
  'pl',
  'pt',
  'ro',
  'sk',
  'sl',
  'sv',
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export class ClassifyDto {
  @ApiProperty({
    description: 'The text to classify',
    minLength: 10,
    maxLength: 512,
    example: 'Smart TV and home entertainment device manufacturing',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  @MaxLength(512)
  @Transform(({ value }: { value: string }) => value.trim())
  text: string;

  @ApiProperty({
    description: 'The language of the input text',
    enum: SUPPORTED_LANGUAGES,
    required: false,
    example: 'en',
  })
  @IsOptional()
  @IsIn(SUPPORTED_LANGUAGES)
  language?: SupportedLanguage;
}

export class ClassifyResultDto {
  @ApiProperty({
    description: 'The classification results',
    isArray: true,
    example: [
      {
        code: '26.20',
        label: 'Manufacture of computers and peripheral equipment',
        confidence: 0.932,
      },
      {
        code: '26.11',
        label: 'Manufacture of electronic components',
        confidence: 0.875,
      },
    ],
  })
  matches: ClassifyResult['matches'];
}
