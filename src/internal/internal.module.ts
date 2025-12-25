import { Module } from '@nestjs/common';
import { InternalClassifyController } from './internal-classify.controller';
import { ClassifyModule } from '../classify/classify.module';
import { SubscriptionModule } from '../subscription/subscription.module';

@Module({
  imports: [ClassifyModule, SubscriptionModule],
  controllers: [InternalClassifyController],
})
export class InternalModule {}
