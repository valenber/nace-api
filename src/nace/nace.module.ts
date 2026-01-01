import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { EmbeddingModule } from '../embedding/embedding.module';
import { NaceService } from './nace.service';

@Module({
  imports: [DatabaseModule, EmbeddingModule],
  providers: [NaceService],
  exports: [NaceService],
})
export class NaceModule {}
