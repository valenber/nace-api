import SMTPConnection from 'nodemailer/lib/smtp-connection';

export function sanitizeSmtpError(error: SMTPConnection.SMTPError): string {
  // only log type and code, discard message entirely to prevent credential leakage
  const errorType = error.name || 'Error';
  const errorCode = error.code || 'UNKNOWN';

  return `SMTP ${errorType} (code: ${errorCode})`;
}
