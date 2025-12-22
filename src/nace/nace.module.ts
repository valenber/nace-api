import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { NaceService } from './nace.service';

@Module({
  imports: [DatabaseModule],
  providers: [NaceService],
  exports: [NaceService],
})
export class NaceModule {}
