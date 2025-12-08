import { Injectable, BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
import { logSecurity } from '../logger/logger.config';

@Injectable()
export class HibpService {
  private readonly HIBP_API_URL = 'https://api.pwnedpasswords.com/range/';

  async checkPassword(password: string): Promise<void> {
    const sha1Hash = createHash('sha1')
      .update(password)
      .digest('hex')
      .toUpperCase();

    const prefix = sha1Hash.substring(0, 5);
    const suffix = sha1Hash.substring(5);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);

      const response = await fetch(`${this.HIBP_API_URL}${prefix}`, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'nace-api',
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HIBP API returned status ${response.status}`);
      }

      const data = await response.text();
      const hashes = data.split('\n');

      const found = hashes.some((line: string) => {
        const [hashSuffix] = line.split(':');
        return hashSuffix === suffix;
      });

      if (found) {
        logSecurity.warn({
          event: 'weak_password_detected',
          context: { reason: 'found_in_hibp' },
        });
        throw new BadRequestException(
          'Password has been compromised in a data breach. Please choose a different password.',
        );
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      logSecurity.error({
        event: 'hibp_check_failed',
        context: {
          error: error instanceof Error ? error.message : String(error),
        },
      });

      logSecurity.warn({
        event: 'hibp_check_skipped',
        context: { reason: 'service_unavailable' },
      });
    }
  }
}
