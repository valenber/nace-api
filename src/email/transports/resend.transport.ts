import { Resend } from 'resend';
import { EmailTransport, EmailMessage } from './email-transport.interface';

export class ResendTransport implements EmailTransport {
  private client: Resend;

  constructor(
    apiKey: string,
    private from: string,
    private fromName?: string,
  ) {
    this.client = new Resend(apiKey);
  }

  async send(message: EmailMessage): Promise<void> {
    const fromAddress = message.from ?? `${this.fromName} <${this.from}>`;

    const { error } = await this.client.emails.send({
      from: fromAddress,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });

    if (error) {
      console.error('[Resend send error]', error);
      const sanitized = new Error(`ResendError (code: ${error.name})`);
      sanitized.name = 'ResendError';
      throw sanitized;
    }
  }
}
