import { Module, Global } from '@nestjs/common';
import { EmailService } from './email.service';
import { SmtpTransport } from './transports/smtp.transport';
import { ConsoleTransport } from './transports/console.transport';
import { EmailTransport } from './transports/email-transport.interface';
import { config } from '../config';

const emailTransportProvider = {
  provide: 'EMAIL_TRANSPORT',
  useFactory: (): EmailTransport => {
    if (config.email.transport === 'console') {
      return new ConsoleTransport();
    }

    return new SmtpTransport({
      host: config.email.smtp.host,
      port: config.email.smtp.port,
      secure: config.email.smtp.secure,
      auth: {
        user: config.email.smtp.user,
        pass: config.email.smtp.pass,
      },
      from: config.email.from,
      fromName: config.email.fromName,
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
