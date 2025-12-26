import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';

interface JwtUser {
  id: string;
  email: string;
}

interface JwtRequest extends Request {
  user?: JwtUser;
}

@Injectable()
export class JwtThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const jwtReq = req as unknown as JwtRequest;
    const userId = jwtReq.user?.id;

    if (!userId) {
      return Promise.resolve('unknown-user');
    }

    return Promise.resolve(`user:${userId}`);
  }
}
