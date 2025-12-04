import { sanitizeSmtpError } from './error-sanitizer.util';
import SMTPConnection from 'nodemailer/lib/smtp-connection';

class TestSMTPError extends Error implements SMTPConnection.SMTPError {
  code?: string;
  response?: string;
  responseCode?: number;
  command?: string;
}

describe('error-sanitizer.util', () => {
  describe('sanitizeSmtpError', () => {
    it('should return error type and code', () => {
      const error = new TestSMTPError('Connection failed');
      error.name = 'SMTPError';
      error.code = 'ECONNREFUSED';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP SMTPError (code: ECONNREFUSED)');
    });

    it('should use default error name if not provided', () => {
      const error = new TestSMTPError('Some error');
      error.code = 'ETIMEDOUT';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP Error (code: ETIMEDOUT)');
    });

    it('should use UNKNOWN for missing code', () => {
      const error = new TestSMTPError('Error without code');

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP Error (code: UNKNOWN)');
    });

    it('should never include original error message', () => {
      const error = new TestSMTPError(
        'Auth failed for user@host.com with password secret123',
      );
      error.code = 'EAUTH';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP Error (code: EAUTH)');
    });

    it('should handle error with credentials in message', () => {
      const error = new TestSMTPError(
        'smtp://user:password@smtp.example.com connection refused',
      );
      error.code = 'ECONNREFUSED';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP Error (code: ECONNREFUSED)');
    });

    it('should handle error with stack trace', () => {
      const error = new TestSMTPError('Sensitive data in message');
      error.stack =
        'Error: Sensitive data in message\n    at Object.<anonymous> (file.js:10:15)';
      error.code = 'ERR001';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP Error (code: ERR001)');
    });

    it('should handle nodemailer-specific errors', () => {
      const error = new TestSMTPError(
        'Invalid login: 535-5.7.8 Username and Password not accepted',
      );
      error.name = 'AuthError';
      error.code = 'EAUTH';
      error.command = 'AUTH PLAIN';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP AuthError (code: EAUTH)');
    });

    it('should handle network errors', () => {
      const error = new TestSMTPError('getaddrinfo ENOTFOUND smtp.example.com');
      error.code = 'ENOTFOUND';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP Error (code: ENOTFOUND)');
    });

    it('should handle timeout errors', () => {
      const error = new TestSMTPError('Connection timeout');
      error.code = 'ETIMEDOUT';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP Error (code: ETIMEDOUT)');
    });

    it('should handle errors without code property', () => {
      const error = new TestSMTPError('Generic SMTP error');
      error.name = 'SMTPConnectionError';

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP SMTPConnectionError (code: UNKNOWN)');
    });

    it('should handle malformed errors', () => {
      const error = new TestSMTPError('');

      const result = sanitizeSmtpError(error);

      expect(result).toBe('SMTP Error (code: UNKNOWN)');
    });
  });
});
