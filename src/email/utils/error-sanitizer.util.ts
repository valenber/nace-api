export function sanitizeEmailError(error: Error): string {
  const errorType = error.name || 'Error';
  const errorCode = (error as { code?: string }).code || 'UNKNOWN';

  return `${errorType} (code: ${errorCode})`;
}
