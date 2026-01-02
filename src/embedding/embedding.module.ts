import { Module } from '@nestjs/common';
import { config } from '../config';
import { createEmbeddingProvider } from './embedding.factory';
import { EMBEDDING_PROVIDER } from './embedding.interface';

const embeddingProvider = {
  provide: EMBEDDING_PROVIDER,
  useFactory: () => createEmbeddingProvider(config.embedding.model),
};

@Module({
  providers: [embeddingProvider],
  exports: [embeddingProvider],
})
export class EmbeddingModule {}
