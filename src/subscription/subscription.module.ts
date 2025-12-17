import { Module } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { SubscriptionUsageGuard } from './subscription-usage.guard';

@Module({
  providers: [SubscriptionService, SubscriptionUsageGuard],
  exports: [SubscriptionService, SubscriptionUsageGuard],
})
export class SubscriptionModule {}
