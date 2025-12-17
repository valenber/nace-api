import { Module } from '@nestjs/common';
import { ClassifyController } from './classify.controller';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { SubscriptionModule } from '../subscription/subscription.module';

@Module({
  imports: [ApiKeysModule, SubscriptionModule],
  controllers: [ClassifyController],
})
export class ClassifyModule {}
