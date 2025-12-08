import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { hashEmail } from '../utils/email-hash.util';
import { logSecurity } from '../../logger/logger.config';

@Injectable()
export class EmailThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const body = req.body as Record<string, unknown> | undefined;
    const email = body?.email;

    if (!email || typeof email !== 'string') {
      logSecurity.error({
        event: 'email_missing_in_request',
        anomaly: true,
        context: {
          source: 'EmailThrottlerGuard',
          req,
        },
      });

      return Promise.resolve('missing-email');
    }

    // hash email for privacy
    return Promise.resolve(`email:${hashEmail(email)}`);
  }
}
