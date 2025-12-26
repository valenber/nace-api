import { Module } from '@nestjs/common';
import { ClassifyController } from './classify.controller';
import { ClassifyService } from './classify.service';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import { NaceModule } from '../nace/nace.module';

@Module({
  imports: [ApiKeysModule, SubscriptionModule, NaceModule],
  controllers: [ClassifyController],
  providers: [ClassifyService],
  exports: [ClassifyService],
})
export class ClassifyModule {}
