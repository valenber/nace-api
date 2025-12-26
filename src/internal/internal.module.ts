import { Module } from '@nestjs/common';
import { InternalClassifyController } from './internal-classify.controller';
import { ClassifyModule } from '../classify/classify.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { JwtUsageGuard } from '../auth/jwt-usage.guard';

@Module({
  imports: [ClassifyModule, SubscriptionModule],
  controllers: [InternalClassifyController],
  providers: [JwtUsageGuard],
})
export class InternalModule {}
