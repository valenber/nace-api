export function sanitizeSmtpError(error: Error): string {
  // only log type and code, discard message entirely to prevent credential leakage
  const errorType = error.name || 'Error';
  const errorCode = (error as any).code || 'UNKNOWN';

  return `SMTP ${errorType} (code: ${errorCode})`;
}
