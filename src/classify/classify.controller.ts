import { Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiKeyGuard } from '../api-keys/guards/api-key.guard';
import type { ApiKeyRequest } from '../api-keys/guards/api-key.guard';
import { ApiKeyThrottlerGuard } from '../api-keys/guards/api-key-throttler.guard';

@Controller('classify')
export class ClassifyController {
  @Post()
  @HttpCode(200)
  @UseGuards(ApiKeyGuard, ApiKeyThrottlerGuard)
  @Throttle({
    default: {
      limit: parseInt(process.env.API_RATE_LIMIT_PER_MINUTE ?? '60', 10),
      ttl: 60000,
    },
  })
  classify(@Req() _req: ApiKeyRequest) {
    return { message: 'Classification successful' };
  }
}
