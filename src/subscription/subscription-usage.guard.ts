import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { ApiKeyRequest } from '../api-keys/guards/api-key.guard';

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
