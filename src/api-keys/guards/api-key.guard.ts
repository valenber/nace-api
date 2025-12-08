import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiKeysService } from '../api-keys.service';

export interface ApiKeyInfo {
  id: string;
  userId: string;
  name: string;
}

export interface ApiKeyRequest extends Request {
  apiKey: ApiKeyInfo;
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      throw new UnauthorizedException('Missing authorization header');
    }

    const [type, key] = authHeader.split(' ');

    if (type !== 'Bearer' || !key) {
      throw new UnauthorizedException('Invalid authorization header format');
    }

    const apiKeyInfo = await this.apiKeysService.validateKey(key);

    if (!apiKeyInfo) {
      throw new UnauthorizedException('Invalid or revoked API key');
    }

    (request as ApiKeyRequest).apiKey = apiKeyInfo;

    return true;
  }
}
