import { Module } from '@nestjs/common';
import { VectorStorageModule } from '../vector-storage/vector-storage.module';
import { EmbeddingModule } from '../embedding/embedding.module';
import { NaceService } from './nace.service';

@Module({
  imports: [VectorStorageModule, EmbeddingModule],
  providers: [NaceService],
  exports: [NaceService],
})
export class NaceModule {}
