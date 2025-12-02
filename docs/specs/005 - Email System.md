# Email System Specification

## Overview

Minimal transactional email system for sending automated emails (verification, notifications). Provider-agnostic design allows swapping SMTP/API services without code changes. Integrates with existing Pino logging ([003 - Logging](./003%20-%20Logging.md)) for audit trails.

**Current Use Cases**: Registration verification emails (see [004 - User Registration](./004%20-%20User%20Registration.md))

**Future Use Cases** (from [Product Specs](../Product%20specs.md)):

- API key creation/revocation notifications
- Subscription tier changes
- Payment confirmations
- Usage limit warnings

## Architecture

### Components

```
EmailModule (global module)
├── EmailService (injectable)
│   ├── send(template, recipient, variables)
│   └── sendRegistrationEmail(email, token)
├── EmailTransport (interface/strategy)
│   ├── SMTPTransport (Nodemailer - default)
│   └── ConsoleTransport (development/testing)
└── EmailTemplates (plain text for now)
    └── registration-verification.txt
```

### Email Templates

**Location**: `src/email/templates/`

**Format**: Plain text with variable substitution (`{{variable}}` syntax)

**registration-verification.txt**:

```
Subject: Verify your email address

Hello,

Click the link below to verify your email and set your password:

{{setPasswordUrl}}

This link expires in 24 hours.

If you didn't request this, you can safely ignore this email.
```

## Configuration

**Environment Variables**:

```bash
# Email provider settings
EMAIL_TRANSPORT=smtp              # 'smtp' or 'console' (dev mode)
EMAIL_FROM=noreply@example.com    # Sender address
EMAIL_FROM_NAME=NACE API          # Sender display name

# SMTP settings (when EMAIL_TRANSPORT=smtp)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false                 # true for 465, false for 587/other
SMTP_USER=username
SMTP_PASS=password

# Application settings
APP_URL=https://example.com       # Base URL for generating links
```

## Dependencies

- `nodemailer` for SMTP/email sending
- Integrates with existing `pino` logger (no new logging dependencies)

## Logging

Email events integrate with existing Pino logger (see [003 - Logging](./003%20-%20Logging.md)) and are written to `security-YYYY-MM-DD.log`:

**Events**: `email_sent`, `email_failed`

**Logging Strategy**:

- **Prefer userId** when recipient is an existing user (enables debugging via database lookup)
- **Hash email** only for pre-registration flows where userId doesn't exist yet
- **Never log** plain email addresses or full email content

**Note on Rate Limiting**: EmailService does not implement rate limiting. Callers are responsible for applying appropriate throttling (see specific use cases like [004 - User Registration](./004%20-%20User%20Registration.md) for examples).

## Security Considerations

### Credential Storage

- **Never commit credentials**: Use `.env` files (git-ignored)
- **Production**: Use environment variables or secrets manager
- **Validation**: Fail loudly on startup if SMTP credentials missing in production

### Email Security

- **Input Sanitization**: Email addresses validated before sending (prevents header injection)
- **Error Sanitization**: Conservative approach - only log error type and code, discard message entirely to prevent credential leakage in unexpected error formats
- **Error Hiding**: Never expose SMTP errors to API responses (prevents email enumeration)
- **Privacy**: Never log full email content or tokens
- **Content Security**: Templates are static files (no user-controlled template content)

## Error Handling

### Failure Scenarios

1. **SMTP Connection Failed**:
   - Log error with sanitized message
   - Return success to user (prevents email enumeration per 004)
   - Alert ops team via logs

2. **Invalid Recipient Email**:
   - Log warning
   - Return success to user (not our problem if user typed wrong email)

3. **Rate Limit Exceeded**:
   - Return 429 (handled by EmailThrottlerGuard, not EmailService)

4. **Template Not Found**:
   - Throw error immediately (developer mistake, fail loudly)

### Graceful Degradation

If email service is unavailable:

- Registration endpoint still returns success (generic response per 004)
- User doesn't know email failed (prevents email enumeration)
- Ops team alerted via error logs
- User can request new registration email (within rate limits)

## Development Mode

For local development and testing, set the transport to `console` to avoid sending real emails:

```bash
EMAIL_TRANSPORT=console  # Logs emails to Pino logger instead of sending
                        # Includes: email_hash, subject, body_preview (200 chars, URLs redacted)
                        # URLs replaced with [set_password_url] to prevent token leakage
```

## Integration Points

### AuthModule (004)

- `AuthController.register()` → `EmailService.sendRegistrationEmail()`
- Protected by `EmailThrottlerGuard`

### Logging (003)

- Emits structured events that are written to security log

### Rate Limiting (002)

- Reuses in-memory throttler infrastructure
- Custom guard tracks by email address (not just IP)
