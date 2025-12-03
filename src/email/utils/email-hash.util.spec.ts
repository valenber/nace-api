import { hashEmail } from './email-hash.util';

describe('email-hash.util', () => {
  describe('hashEmail', () => {
    it('should produce consistent hash for same email', () => {
      const email = 'test@example.com';

      const hash1 = hashEmail(email);
      const hash2 = hashEmail(email);

      expect(hash1).toBe(hash2);
    });

    it('should be case-insensitive', () => {
      const lowercase = hashEmail('test@example.com');
      const uppercase = hashEmail('TEST@EXAMPLE.COM');
      const mixedCase = hashEmail('Test@Example.Com');

      expect(lowercase).toBe(uppercase);
      expect(lowercase).toBe(mixedCase);
    });

    it('should trim whitespace', () => {
      const trimmed = hashEmail('test@example.com');
      const withSpaces = hashEmail('  test@example.com  ');
      const withTabs = hashEmail('\ttest@example.com\t');

      expect(withSpaces).toBe(trimmed);
      expect(withTabs).toBe(trimmed);
    });

    it('should produce different hashes for different emails', () => {
      const hash1 = hashEmail('user1@example.com');
      const hash2 = hashEmail('user2@example.com');
      const hash3 = hashEmail('test@different.com');

      expect(hash1).not.toBe(hash2);
      expect(hash1).not.toBe(hash3);
      expect(hash2).not.toBe(hash3);
    });

    it('should return 16 character hex string', () => {
      const hash = hashEmail('test@example.com');

      expect(hash).toHaveLength(16);
      expect(hash).toMatch(/^[0-9a-f]{16}$/);
    });

    it('should produce known hash for known email', () => {
      const hash = hashEmail('test@example.com');

      expect(hash).toBe('973dfe463ec85785');
    });

    it('should handle email with plus addressing', () => {
      const hash = hashEmail('user+tag@example.com');

      expect(hash).toHaveLength(16);
      expect(hash).toMatch(/^[0-9a-f]{16}$/);
    });

    it('should handle subdomain emails', () => {
      const hash = hashEmail('user@subdomain.example.com');

      expect(hash).toHaveLength(16);
      expect(hash).toMatch(/^[0-9a-f]{16}$/);
    });

    it('should handle international domain', () => {
      const hash = hashEmail('user@例え.jp');

      expect(hash).toHaveLength(16);
      expect(hash).toMatch(/^[0-9a-f]{16}$/);
    });
  });
});
