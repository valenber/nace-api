import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { JwtThrottlerGuard } from '../auth/jwt-throttler.guard';
import { JwtUsageGuard } from '../auth/jwt-usage.guard';
import { ClassifyResult, ClassifyService } from '../classify/classify.service';
import { ClassifyDto } from '../classify/dto/classify.dto';
import { config } from '../config';

@Controller('internal/classify')
export class InternalClassifyController {
  constructor(private readonly classifyService: ClassifyService) {}

  @Post()
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, JwtThrottlerGuard, JwtUsageGuard)
  @Throttle({
    default: {
      limit: config.throttle.apiRateLimit,
      ttl: 60000,
    },
  })
  async classify(@Body() dto: ClassifyDto): Promise<ClassifyResult> {
    return this.classifyService.classify(dto.text, dto.language);
  }
}
