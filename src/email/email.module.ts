import { Module, Global } from '@nestjs/common';
import { EmailService } from './email.service';
import { SmtpTransport } from './transports/smtp.transport';
import { ConsoleTransport } from './transports/console.transport';
import { EmailTransport } from './transports/email-transport.interface';

/**
 * Factory provider for EMAIL_TRANSPORT
 * Selects transport implementation based on environment variable
 */
const emailTransportProvider = {
  provide: 'EMAIL_TRANSPORT',
  useFactory: (): EmailTransport => {
    const transportType = process.env.EMAIL_TRANSPORT || 'smtp';

    if (transportType === 'console') {
      return new ConsoleTransport();
    }

    // default to SMTP transport
    return new SmtpTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT
        ? parseInt(process.env.SMTP_PORT, 10)
        : undefined,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      from: process.env.EMAIL_FROM,
      fromName: process.env.EMAIL_FROM_NAME,
    });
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
