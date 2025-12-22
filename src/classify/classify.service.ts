import { Injectable } from '@nestjs/common';
import { NaceService } from '../nace/nace.service';

export interface ClassifyResult {
  matches: Array<{
    code: string;
    label: string;
    level: string;
    confidence: number;
  }>;
}

const MAX_MATCHES = 5;

@Injectable()
export class ClassifyService {
  constructor(private readonly naceService: NaceService) {}

  async classify(text: string): Promise<ClassifyResult> {
    const results = await this.naceService.searchSimilar(text, MAX_MATCHES);

    return {
      matches: results.map((r) => ({
        code: r.code,
        label: r.labels.en || Object.values(r.labels)[0],
        level: r.level,
        confidence: r.similarity,
      })),
    };
  }
}
