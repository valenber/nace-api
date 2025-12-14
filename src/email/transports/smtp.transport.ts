import nodemailer, { Transporter } from 'nodemailer';
import { EmailTransport, EmailMessage } from './email-transport.interface';
import { sanitizeSmtpError } from '../utils/error-sanitizer.util';
import { config as appConfig } from '../../config';

export interface SmtpConfig {
  host?: string;
  port?: number;
  secure?: boolean;
  auth?: {
    user?: string;
    pass?: string;
  };
  from?: string;
  fromName?: string;
}

export class SmtpTransport implements EmailTransport {
  private transporter: Transporter;

  constructor(private config: SmtpConfig) {
    // validate configuration exists in production
    if (appConfig.email.transport === 'smtp' && appConfig.server.isProduction) {
      if (
        !config.host ||
        !config.auth?.user ||
        !config.auth?.pass ||
        !config.from
      ) {
        throw new Error(
          'SMTP configuration incomplete in production mode. Required: SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM',
        );
      }
    }

    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port ?? 587,
      secure: config.secure ?? false,
      auth: config.auth
        ? {
            user: config.auth.user,
            pass: config.auth.pass,
          }
        : undefined,
      pool: true, // for better performance
    });
  }

  async send(message: EmailMessage): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: message.from ?? `"${this.config.fromName}" <${this.config.from}>`,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });
    } catch (error) {
      // full error to stderr for debugging (Railway captures this)
      console.error('[SMTP send error]', error);
      // sanitized version for structured logs (no credentials)
      const sanitized = new Error(sanitizeSmtpError(error as Error));
      sanitized.name = 'SMTPError';
      throw sanitized;
    }
  }

  async verify(): Promise<void> {
    try {
      // check connection to provider
      await this.transporter.verify();
    } catch (error) {
      // full error to stderr for debugging (Railway captures this)
      console.error('[SMTP verify error]', error);
      // sanitized version for structured logs (no credentials)
      const sanitized = new Error(sanitizeSmtpError(error as Error));
      sanitized.name = 'SMTPVerifyError';
      throw sanitized;
    }
  }
}
