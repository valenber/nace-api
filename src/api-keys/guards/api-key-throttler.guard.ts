import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { ApiKeyRequest } from './api-key.guard';

@Injectable()
export class ApiKeyThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const apiKeyReq = req as unknown as ApiKeyRequest;
    const apiKeyId = apiKeyReq.apiKey?.id;

    if (!apiKeyId) {
      return Promise.resolve('unknown-key');
    }

    return Promise.resolve(`api-key:${apiKeyId}`);
  }
}
