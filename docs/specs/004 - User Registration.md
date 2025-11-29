# User Registration Specification

## Overview

Email-first self-service registration with token-only verification. Users submit email, verify ownership via link, set password on verified page, then access dashboard.

## Implementation

### Registration Flow

1. **Register**: POST `/auth/register` with email → generates JWT token → sends verification email with set-password link
2. **Set Password**: GET `/auth/set-password?token=<jwt>` → displays password form → POST `/auth/set-password` with token + password → creates verified account
3. **Login**: POST `/auth/login` (existing) → works immediately (account already active)

### Components

- **RegisterDto**: Email validation only (password set later)
- **SetPasswordDto**: Token + password validation (12-128 chars, valid JWT)
- **AuthService.generateRegistrationToken**: JWT with 24h expiry (payload: `{email: string, type: 'email-registration'}`)
- **AuthService.verifyRegistrationToken**: JWT verification + email extraction
- **UserService.create**: Insert user with `isActive: true`, `emailVerified: true` (created post-verification)
- **EmailService**: Send registration emails with set-password link (see [005 - Email System](./005%20-%20Email%20System.md))
- **EmailThrottlerGuard**: Custom throttle guard tracking by email address (prevents email bombing)

### Database

**Users table** (already exists - no schema changes needed):

- No writes until email verified via token
- Users created in single operation with verified status
- Email unique constraint prevents duplicate set-password attempts

### Security Features

- **Dual Rate Limiting**: 3 requests/hour per IP + 3 requests/hour per email (in-memory throttler)
- **Token-Only Verification**: Stateless JWT proves email ownership (no database writes for spam)
- **Generic Success Responses**: Always returns `200 OK` regardless of email status
- **Password Security**: bcrypt hashing (cost 12) only for verified emails
- **Input Validation**: class-validator on both DTOs (SQL injection, XSS prevention)
- **Audit Logging**: Security events (registration_requested, account_created, set_password_failed)

### Error Handling

- **400 Bad Request**: Invalid email format, weak password (<12 chars), missing fields
- **401 Unauthorized**: Invalid/expired registration token (set-password endpoint)
- **429 Too Many Requests**: Rate limit exceeded (IP or email threshold)

### Security Logging

```typescript
// Registration requested (email may or may not exist)
securityLogger.info({
  event: 'registration_requested',
  email: hash(dto.email), // Hashed for privacy
  ip: req.ip,
});

// Account created successfully
securityLogger.info({
  event: 'account_created',
  userId: user.id,
  ip: req.ip,
});

// Set password failed (expired token, duplicate)
securityLogger.warn({
  event: 'set_password_failed',
  reason: 'expired_token' | 'duplicate_email',
  ip: req.ip,
});
```

## Limitations / Future Improvements

- **In-memory rate limiting**: Doesn't work across multiple servers, resets on restart (P3.4: upgrade to Redis for horizontal scaling)
- **No password strength requirements**: Accepts any 12+ character password (P2.2: add complexity validation)
- **Token reuse possible**: Same token can create account if first attempt fails (acceptable - idempotent operation)
- **24h token expiry**: User must complete within 24h or start over (could extend to 7 days)
