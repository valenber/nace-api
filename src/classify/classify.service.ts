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

@Injectable()
export class ClassifyService {
  constructor(private readonly naceService: NaceService) {}

  async classify(
    text: string,
    language: SupportedLanguage = DEFAULT_LANGUAGE,
  ): Promise<ClassifyResult> {
    const results = await this.naceService.searchSimilar(text, MAX_MATCHES);

    return {
      matches: results.map((r) => ({
        code: r.code,
        label: r.labels[language] || r.labels.en,
        confidence: Math.round(r.similarity * 1000) / 1000,
      })),
    };
  }
}
