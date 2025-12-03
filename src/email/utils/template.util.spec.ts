import {
  parseTemplate,
  substituteVariables,
  validateTemplateExists,
} from './template.util';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

const TEST_TEMPLATES_DIR = join(__dirname, '..', 'templates', 'test-templates');

describe('template.util', () => {
  beforeAll(() => {
    mkdirSync(TEST_TEMPLATES_DIR, { recursive: true });
  });

  afterAll(() => {
    rmSync(TEST_TEMPLATES_DIR, { recursive: true, force: true });
  });

  describe('parseTemplate', () => {
    it('should extract subject and body from valid template', () => {
      const templateContent = `Subject: Test Email

Hello,

This is the body.`;

      writeFileSync(
        join(TEST_TEMPLATES_DIR, 'valid-template.txt'),
        templateContent,
      );

      const result = parseTemplate('test-templates/valid-template');

      expect(result.subject).toBe('Test Email');
      expect(result.body).toBe('Hello,\n\nThis is the body.');
      expect(result.variables).toEqual([]);
    });

    it('should handle multiple blank lines in body correctly', () => {
      const templateContent = `Subject: Multi-line Email

Hello,

Click here:

{{url}}

Thank you.

Regards.`;

      writeFileSync(
        join(TEST_TEMPLATES_DIR, 'multi-blank.txt'),
        templateContent,
      );

      const result = parseTemplate('test-templates/multi-blank');

      expect(result.subject).toBe('Multi-line Email');
      expect(result.body).toBe(
        'Hello,\n\nClick here:\n\n{{url}}\n\nThank you.\n\nRegards.',
      );
      expect(result.variables).toEqual(['url']);
    });

    it('should extract variable names from template', () => {
      const templateContent = `Subject: Variables Test

Hello {{name}},

Your link: {{verifyUrl}}

Token: {{token}}`;

      writeFileSync(join(TEST_TEMPLATES_DIR, 'variables.txt'), templateContent);

      const result = parseTemplate('test-templates/variables');

      expect(result.variables).toEqual(['name', 'verifyUrl', 'token']);
    });

    it('should handle multiple occurrences of same variable', () => {
      const templateContent = `Subject: Repeated Variable

{{url}}

Click: {{url}}

Or try: {{url}}`;

      writeFileSync(join(TEST_TEMPLATES_DIR, 'repeated.txt'), templateContent);

      const result = parseTemplate('test-templates/repeated');

      expect(result.variables).toEqual(['url', 'url', 'url']);
    });

    it('should trim whitespace from subject and body', () => {
      const templateContent = `Subject:   Whitespace Test

   Body with spaces   `;

      writeFileSync(
        join(TEST_TEMPLATES_DIR, 'whitespace.txt'),
        templateContent,
      );

      const result = parseTemplate('test-templates/whitespace');

      expect(result.subject).toBe('Whitespace Test');
      expect(result.body).toBe('Body with spaces');
    });

    it('should throw when template file not found', () => {
      expect(() => parseTemplate('test-templates/nonexistent')).toThrow(
        'Template file not found',
      );
    });

    it('should throw when template missing blank line', () => {
      const templateContent = `Subject: No Blank Line
Body immediately follows`;

      writeFileSync(join(TEST_TEMPLATES_DIR, 'no-blank.txt'), templateContent);

      expect(() => parseTemplate('test-templates/no-blank')).toThrow(
        'Invalid template format',
      );
    });

    it('should throw when template missing subject line', () => {
      const templateContent = `Not a subject

Body text`;

      writeFileSync(
        join(TEST_TEMPLATES_DIR, 'no-subject.txt'),
        templateContent,
      );

      expect(() => parseTemplate('test-templates/no-subject')).toThrow(
        'Template missing subject line',
      );
    });
  });

  describe('substituteVariables', () => {
    it('should replace single variable', () => {
      const template = {
        subject: 'Hello',
        body: 'Click {{url}}',
        variables: ['url'],
      };

      const result = substituteVariables(template, {
        url: 'https://example.com',
      });

      expect(result.body).toBe('Click https://example.com');
    });

    it('should replace multiple different variables', () => {
      const template = {
        subject: 'Hello {{name}}',
        body: 'Click {{url}} with token {{token}}',
        variables: ['name', 'url', 'token'],
      };

      const result = substituteVariables(template, {
        name: 'John',
        url: 'https://example.com',
        token: 'abc123',
      });

      expect(result.subject).toBe('Hello John');
      expect(result.body).toBe('Click https://example.com with token abc123');
    });

    it('should replace multiple occurrences of same variable', () => {
      const template = {
        subject: 'Test',
        body: '{{url}} and {{url}} and {{url}}',
        variables: ['url', 'url', 'url'],
      };

      const result = substituteVariables(template, {
        url: 'https://example.com',
      });

      expect(result.body).toBe(
        'https://example.com and https://example.com and https://example.com',
      );
    });

    it('should handle long JWT tokens in URLs', () => {
      const template = {
        subject: 'Verify',
        body: 'Link: {{url}}',
        variables: ['url'],
      };

      const longToken =
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJlbWFpbCI6InRlc3RAZXhhbXBsZS5jb20ifQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
      const url = `https://example.com/verify?token=${longToken}`;

      const result = substituteVariables(template, { url });

      expect(result.body).toBe(`Link: ${url}`);
    });

    it('should preserve text around variables', () => {
      const template = {
        subject: 'Test',
        body: 'Before {{var}} after',
        variables: ['var'],
      };

      const result = substituteVariables(template, { var: 'VALUE' });

      expect(result.body).toBe('Before VALUE after');
    });

    it('should throw when required variable is missing', () => {
      const template = {
        subject: 'Test',
        body: 'Need {{url}}',
        variables: ['url'],
      };

      expect(() => substituteVariables(template, {})).toThrow(
        'Missing required template variable: url',
      );
    });

    it('should handle empty variable value', () => {
      const template = {
        subject: 'Test',
        body: 'Value: {{var}}',
        variables: ['var'],
      };

      const result = substituteVariables(template, { var: '' });

      expect(result.body).toBe('Value: ');
    });
  });

  describe('validateTemplateExists', () => {
    it('should not throw for valid template', () => {
      const templateContent = `Subject: Valid

Body`;

      writeFileSync(join(TEST_TEMPLATES_DIR, 'valid.txt'), templateContent);

      expect(() =>
        validateTemplateExists('test-templates/valid'),
      ).not.toThrow();
    });

    it('should throw for non-existent template', () => {
      expect(() => validateTemplateExists('test-templates/missing')).toThrow(
        'Template validation failed',
      );
    });

    it('should throw for invalid template format', () => {
      const templateContent = 'Invalid format';

      writeFileSync(join(TEST_TEMPLATES_DIR, 'invalid.txt'), templateContent);

      expect(() => validateTemplateExists('test-templates/invalid')).toThrow(
        'Template validation failed',
      );
    });
  });
});
