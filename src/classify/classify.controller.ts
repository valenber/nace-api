import { Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiKeyGuard } from '../api-keys/guards/api-key.guard';
import type { ApiKeyRequest } from '../api-keys/guards/api-key.guard';
import { ApiKeyThrottlerGuard } from '../api-keys/guards/api-key-throttler.guard';
import { SubscriptionUsageGuard } from '../subscription/subscription-usage.guard';
import { config } from '../config';

@Controller('classify')
export class ClassifyController {
  @Post()
  @HttpCode(200)
  @UseGuards(ApiKeyGuard, ApiKeyThrottlerGuard, SubscriptionUsageGuard)
  @Throttle({
    default: {
      limit: config.throttle.apiRateLimit,
      ttl: 60000,
    },
  })
  classify(@Req() _req: ApiKeyRequest) {
    return { message: 'Classification successful' };
  }
}
