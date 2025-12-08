import { Module } from '@nestjs/common';
import { ClassifyController } from './classify.controller';
import { ApiKeysModule } from '../api-keys/api-keys.module';

@Module({
  imports: [ApiKeysModule],
  controllers: [ClassifyController],
})
export class ClassifyModule {}
