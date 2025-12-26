import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiKeyGuard } from '../api-keys/guards/api-key.guard';
import { ApiKeyThrottlerGuard } from '../api-keys/guards/api-key-throttler.guard';
import { SubscriptionUsageGuard } from '../subscription/subscription-usage.guard';
import { ClassifyService } from './classify.service';
import { ClassifyDto } from './dto/classify.dto';
import { config } from '../config';

@Controller('classify')
export class ClassifyController {
  constructor(private readonly classifyService: ClassifyService) {}

  @Post()
  @HttpCode(200)
  @UseGuards(ApiKeyGuard, ApiKeyThrottlerGuard, SubscriptionUsageGuard)
  @Throttle({
    default: {
      limit: config.throttle.apiRateLimit,
      ttl: 60000,
    },
  })
  async classify(@Body() dto: ClassifyDto) {
    return this.classifyService.classify(dto.text, dto.language);
  }
}
