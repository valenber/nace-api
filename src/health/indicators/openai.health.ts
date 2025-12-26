import { Injectable } from '@nestjs/common';
import {
  HealthIndicatorService,
  type HealthIndicatorResult,
} from '@nestjs/terminus';
import { config } from '../../config';

@Injectable()
export class OpenAIHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
  ) {}

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    const indicator = this.healthIndicatorService.check(key);

    try {
      const start = Date.now();
      const response = await fetch('https://api.openai.com/v1/models', {
        method: 'HEAD',
        headers: {
          Authorization: `Bearer ${config.openai.apiKey}`,
        },
      });
      const responseTime = Date.now() - start;

      if (response.ok) {
        return indicator.up({ responseTime: `${responseTime}ms` });
      }

      return indicator.down();
    } catch {
      return indicator.down();
    }
  }
}
