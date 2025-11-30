import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { hashEmail } from '../utils/email-hash.util';
import { logger } from '../../logger/logger.config';

@Injectable()
export class EmailThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const body = req.body as Record<string, unknown> | undefined;
    const email = body?.email;

    if (!email || typeof email !== 'string') {
      // this should never happen
      logger.error({
        type: 'anomaly',
        event: 'email_missing_in_request',
        source: 'EmailThrottlerGuard',
        component_type: 'guard',
        req,
      });

      return Promise.resolve('missing-email');
    }

    // hash email for privacy
    return Promise.resolve(`email:${hashEmail(email)}`);
  }
}
