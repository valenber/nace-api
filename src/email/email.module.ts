import { Module, Global } from '@nestjs/common';
import { EmailService } from './email.service';
import { ResendTransport } from './transports/resend.transport';
import { ConsoleTransport } from './transports/console.transport';
import { EmailTransport } from './transports/email-transport.interface';
import { config } from '../config';

const emailTransportProvider = {
  provide: 'EMAIL_TRANSPORT',
  useFactory: (): EmailTransport => {
    if (config.email.transport === 'console') {
      return new ConsoleTransport();
    }

    if (!config.email.apiKey || !config.email.from) {
      throw new Error(
        'Email configuration incomplete. Required: EMAIL_API_KEY, EMAIL_FROM',
      );
    }

    return new ResendTransport(
      config.email.apiKey,
      config.email.from,
      config.email.fromName,
    );
  },
};

/**
 * Email module - Global module for sending transactional emails
 * Exports EmailService for use across the application
 */
@Global()
@Module({
  providers: [EmailService, emailTransportProvider],
  exports: [EmailService],
})
export class EmailModule {}
