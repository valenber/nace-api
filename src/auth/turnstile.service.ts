import { BadRequestException, Injectable } from '@nestjs/common';
import { config } from '../config';

/**
 * Cloudflare Turnstile CAPTCHA validation service
 *
 * Turnstile is a privacy-friendly CAPTCHA alternative that verifies
 * that requests come from real browsers without user interaction.
 *
 * @see https://www.cloudflare.com/products/turnstile/
 */
@Injectable()
export class TurnstileService {
  /**
   * Validate a Turnstile token from the client
   *
   * @param token - The Turnstile token from the frontend widget
   * @param remoteIp - Optional IP address of the client for additional validation
   * @returns true if the token is valid
   * @throws BadRequestException if validation fails
   */
  async validate(
    token: string | undefined,
    remoteIp?: string,
  ): Promise<boolean> {
    // If Turnstile is not configured, skip validation (for development)
    if (!config.turnstile.secretKey) {
      return true;
    }

    if (!token) {
      throw new BadRequestException('CAPTCHA token is required');
    }

    const formData = new URLSearchParams({
      secret: config.turnstile.secretKey,
      response: token,
      ...(remoteIp && { remoteip: remoteIp }),
    });

    try {
      const result = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formData,
        },
      );

      const outcome = (await result.json()) as {
        success: boolean;
        'error-codes'?: string[];
      };

      if (!outcome.success) {
        const errorCodes = outcome['error-codes']?.join(', ') || 'unknown';
        throw new BadRequestException(
          `CAPTCHA validation failed: ${errorCodes}`,
        );
      }

      return true;
    } catch (error) {
      // If it's already a BadRequestException, rethrow it
      if (error instanceof BadRequestException) {
        throw error;
      }
      // Network error or other failure - allow the request but log it
      // We don't want to block all users if Turnstile is down
      console.error('Turnstile validation error:', error);
      return true;
    }
  }
}
