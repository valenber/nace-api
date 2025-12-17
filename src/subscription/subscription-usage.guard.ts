import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { ApiKeyRequest } from '../api-keys/guards/api-key.guard';
import { logSecurity } from '../logger/logger.config';

@Injectable()
export class SubscriptionUsageGuard implements CanActivate {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ApiKeyRequest>();

    if (!request.apiKey?.userId) {
      return true;
    }

    const subscription = await this.subscriptionService.findByUserId(
      request.apiKey.userId,
    );

    if (!subscription) {
      logSecurity.warn({
        event: 'subscription_not_found',
        userId: request.apiKey.userId,
        anomaly: true,
      });
      throw new HttpException(
        'No active subscription found',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const { allowed, currentUsage, limit } =
      await this.subscriptionService.checkAndIncrementUsage(
        request.apiKey.userId,
        subscription.createdAt,
        subscription.tier,
      );

    if (!allowed) {
      logSecurity.warn({
        event: 'subscription_limit_exceeded',
        userId: request.apiKey.userId,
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
