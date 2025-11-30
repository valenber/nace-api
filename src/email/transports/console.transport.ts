import { logger } from '../../logger/logger.config';
import { hashEmail } from '../utils/email-hash.util';
import { EmailTransport, EmailMessage } from './email-transport.interface';

export class ConsoleTransport implements EmailTransport {
  send(message: EmailMessage): Promise<void> {
    const normalizedText = message.text
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/https?:\/\/[^\s]+/g, '[set_password_url]');

    logger.info({
      event: 'email_sent_console',
      email_hash: hashEmail(message.to),
      subject: message.subject,
      body_preview: normalizedText.substring(0, 200),
    });
    return Promise.resolve();
  }

  verify(): Promise<void> {
    // console always works - nothing to verify
    return Promise.resolve();
  }
}
