import { Injectable } from '@nestjs/common';
import { NaceService } from '../nace/nace.service';
import { SupportedLanguage } from './dto/classify.dto';

export interface ClassifyResult {
  matches: Array<{
    code: string;
    label: string;
    confidence: number;
  }>;
}

const MAX_MATCHES = 5;
const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

export function normalizeText(input: string): string {
  return input
    .normalize('NFC') // Unicode canonical form
    .toLowerCase() // Case folding
    .replace(/[“”„‟]/g, '"') // Normalize quotes
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[–—−]/g, '-') // Normalize dashes
    .replace(/\s+/g, ' ') // Collapse whitespace
    .trim(); // Trim edges
}

@Injectable()
export class ClassifyService {
  constructor(private readonly naceService: NaceService) {}

  async classify(
    text: string,
    language: SupportedLanguage = DEFAULT_LANGUAGE,
  ): Promise<ClassifyResult> {
    const normalizedText = normalizeText(text);
    const results = await this.naceService.searchSimilar(
      normalizedText,
      MAX_MATCHES,
      language,
    );

    return {
      matches: results.map((r) => ({
        code: r.code,
        label: r.labels[language] || r.labels.en,
        confidence: Math.round(r.similarity * 1000) / 1000,
      })),
    };
  }
}
