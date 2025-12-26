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
  keyType: string;
  allowedOrigins: string[] | null;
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

    // Validate origin for public keys
    if (apiKeyInfo.keyType === 'public') {
      const origin = request.headers.origin;

      if (!origin) {
        throw new UnauthorizedException(
          'Public keys require Origin header to be set',
        );
      }

      if (
        !apiKeyInfo.allowedOrigins ||
        apiKeyInfo.allowedOrigins.length === 0
      ) {
        throw new UnauthorizedException(
          'Public key has no allowed origins configured',
        );
      }

      const isOriginAllowed = apiKeyInfo.allowedOrigins.some((allowed) => {
        // Support wildcard subdomains (e.g., *.example.com)
        if (allowed.includes('*')) {
          const pattern = allowed.replace(/\*/g, '.*');
          const regex = new RegExp(`^${pattern}$`);
          return regex.test(origin);
        }
        return origin === allowed;
      });

      if (!isOriginAllowed) {
        throw new UnauthorizedException(
          'Origin not allowed for this public API key',
        );
      }
    }

    (request as ApiKeyRequest).apiKey = apiKeyInfo;

    return true;
  }
}
