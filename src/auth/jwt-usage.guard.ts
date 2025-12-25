import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request } from 'express';
import { SubscriptionService } from '../subscription/subscription.service';
import { logSecurity } from '../logger/logger.config';

interface JwtUser {
  id: string;
  email: string;
}

interface JwtRequest extends Request {
  user?: JwtUser;
}

@Injectable()
export class JwtUsageGuard implements CanActivate {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<JwtRequest>();

    if (!request.user?.id) {
      return true;
    }

    const userId = request.user.id;

    const subscription = await this.subscriptionService.findByUserId(userId);

    if (!subscription) {
      logSecurity.warn({
        event: 'subscription_not_found',
        userId,
        anomaly: true,
      });
      throw new HttpException(
        'No active subscription found',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const { allowed, currentUsage, limit } =
      await this.subscriptionService.checkAndIncrementUsage(
        userId,
        subscription.createdAt,
        subscription.tier,
      );

    if (!allowed) {
      logSecurity.warn({
        event: 'subscription_limit_exceeded',
        userId,
        context: { currentUsage, limit, tier: subscription.tier },
      });
      throw new HttpException(
        {
          message: 'Monthly request limit exceeded',
          currentUsage,
          limit,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
