import { sanitizeEmailError } from './error-sanitizer.util';

class TestError extends Error {
  code?: string;
}

describe('error-sanitizer.util', () => {
  describe('sanitizeEmailError', () => {
    it('should return error type and code', () => {
      const error = new TestError('Connection failed');
      error.name = 'ResendError';
      error.code = 'validation_error';

      const result = sanitizeEmailError(error);

      expect(result).toBe('ResendError (code: validation_error)');
    });

    it('should use default error name if not provided', () => {
      const error = new TestError('Some error');
      error.code = 'ETIMEDOUT';

      const result = sanitizeEmailError(error);

      expect(result).toBe('Error (code: ETIMEDOUT)');
    });

    it('should use UNKNOWN for missing code', () => {
      const error = new TestError('Error without code');

      const result = sanitizeEmailError(error);

      expect(result).toBe('Error (code: UNKNOWN)');
    });

    it('should never include original error message', () => {
      const error = new TestError('Auth failed with API key re_xxxxx');
      error.code = 'unauthorized';

      const result = sanitizeEmailError(error);

      expect(result).toBe('Error (code: unauthorized)');
      expect(result).not.toContain('re_xxxxx');
    });

    it('should handle standard Error objects', () => {
      const error = new Error('Generic error');

      const result = sanitizeEmailError(error);

      expect(result).toBe('Error (code: UNKNOWN)');
    });
  });
});
