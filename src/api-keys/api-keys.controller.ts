import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto } from './dto';
import { logSecurity } from '../logger/logger.config';
import { User } from '../user/user.entity';

interface AuthedRequest extends ExpressRequest {
  user: Omit<User, 'passwordHash'>;
}

@Controller('api-keys')
@UseGuards(JwtAuthGuard)
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Post()
  @HttpCode(201)
  async create(
    @Body() createApiKeyDto: CreateApiKeyDto,
    @Req() req: AuthedRequest,
  ) {
    // Validate that public keys have allowed origins
    if (
      createApiKeyDto.keyType === 'public' &&
      (!createApiKeyDto.allowedOrigins ||
        createApiKeyDto.allowedOrigins.length === 0)
    ) {
      throw new BadRequestException(
        'Public keys must have at least one allowed origin',
      );
    }

    const { key, apiKey } = await this.apiKeysService.create(
      req.user.id,
      createApiKeyDto.name,
      {
        keyType: createApiKeyDto.keyType,
        allowedOrigins: createApiKeyDto.allowedOrigins,
      },
    );

    logSecurity.info({
      event: 'api_key_created',
      userId: req.user.id,
      ip: req.ip,
      context: { keyId: apiKey.id, keyType: apiKey.keyType },
    });

    return {
      id: apiKey.id,
      key,
      name: apiKey.name,
      keyHint: apiKey.keyHint,
      keyType: apiKey.keyType,
      allowedOrigins: apiKey.allowedOrigins,
      createdAt: apiKey.createdAt,
    };
  }

  @Get()
  async list(@Req() req: AuthedRequest) {
    const keys = await this.apiKeysService.listByUser(req.user.id);

    return keys.map((key) => ({
      id: key.id,
      name: key.name,
      keyHint: key.keyHint,
      keyType: key.keyType,
      key: key.keyType === 'public' ? key.publicKey : undefined,
      allowedOrigins: key.allowedOrigins,
      createdAt: key.createdAt,
      revokedAt: key.revokedAt,
    }));
  }

  @Post(':id/revoke')
  @HttpCode(200)
  async revoke(@Param('id') id: string, @Req() req: AuthedRequest) {
    const apiKey = await this.apiKeysService.revoke(id, req.user.id);

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    logSecurity.info({
      event: 'api_key_revoked',
      userId: req.user.id,
      ip: req.ip,
      context: { keyId: apiKey.id },
    });

    return {
      id: apiKey.id,
      name: apiKey.name,
      keyHint: apiKey.keyHint,
      revokedAt: apiKey.revokedAt,
    };
  }
}
