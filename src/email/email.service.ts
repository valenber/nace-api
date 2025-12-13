import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import type { EmailTransport } from './transports/email-transport.interface';
import {
  parseTemplate,
  substituteVariables,
  validateTemplateExists,
} from './utils/template.util';
import { hashEmail } from './utils/email-hash.util';
import { sanitizeSmtpError } from './utils/error-sanitizer.util';
import { logSecurity } from '../logger/logger.config';
import { config } from '../config';

/**
 * Email service for sending transactional emails
 * Integrates with transport layer and template system
 */
@Injectable()
export class EmailService implements OnModuleInit {
  constructor(
    @Inject('EMAIL_TRANSPORT') private readonly transport: EmailTransport,
  ) {}

  async onModuleInit() {
    // Validate templates exist at startup (fail fast if missing)
    try {
      validateTemplateExists('registration-verification');
    } catch (error) {
      throw new Error(
        `Email template validation failed: ${(error as Error).message}`,
      );
    }

    // Verify transport configuration at startup
    try {
      await this.transport.verify();
    } catch (error) {
      // Log error but allow app to start (graceful degradation)
      logSecurity.error({
        event: 'email_transport_verification_failed',
        context: {
          error: error instanceof Error ? error.message : String(error),
        },
      });
    }
  }

  /**
   * Email verification with a link to set password page with JWT token
   */
  async sendRegistrationEmail(email: string, token: string): Promise<void> {
    try {
      const setPasswordUrl = `${config.email.appUrl}/auth/set-password?token=${token}`;

      const template = parseTemplate('registration-verification');
      const { subject, body } = substituteVariables(template, {
        setPasswordUrl,
      });

      await this.transport.send({
        to: email,
        subject,
        text: body,
      });

      logSecurity.info({
        event: 'email_sent',
        context: {
          email_hash: hashEmail(email),
          template: 'registration-verification',
          transport: config.email.transport,
        },
      });
    } catch (error) {
      logSecurity.error({
        event: 'email_failed',
        context: {
          email_hash: hashEmail(email),
          template: 'registration-verification',
          error:
            error instanceof Error ? sanitizeSmtpError(error) : String(error),
        },
      });
      // don't throw - caller should not know that call failed
    }
  }
}
