# User Registration Specification

## Overview

Email-first self-service registration with token-only verification. Users submit email, verify ownership via link, set password on verified page, then access dashboard.

## Implementation

### Registration Flow

1. **Register**: POST `/auth/register` with email → generates JWT token → sends verification email with set-password link
2. **Set Password**: GET `/auth/set-password?token=<jwt>` → displays password form → POST `/auth/set-password` with token + password → creates verified account
3. **Login**: POST `/auth/login` (existing) → works immediately (account already active)

### Requirements

- **Email Validation**: Validate email format on registration request
- **Password Validation**: 12-128 characters on set-password request
- **Password Breach Check**: Validate password against Have I Been Pwned database using k-anonymity API (sends only first 5 chars of SHA-1 hash)
- **Registration Token**: JWT with 24h expiry containing email and type (`email-registration`)
- **Token Verification**: Validate JWT and extract email before account creation
- **User Creation**: Insert user with `isActive: true`, `emailVerified: true` (post-verification only)
- **Email Delivery**: Send verification emails with set-password link (see [005 - Email System](./005%20-%20Email%20System.md))
- **Email Rate Limiting**: Track throttling by email address (prevents email bombing)

### Database

**Users table** (already exists - no schema changes needed):

- No writes until email verified via token
- Users created in single operation with verified status
- Email unique constraint prevents duplicate set-password attempts

### Security Features

- **Dual Rate Limiting**: 3 requests/hour per IP + 3 requests/hour per email (in-memory throttler)
- **Token-Only Verification**: Stateless JWT proves email ownership (no database writes for spam)
- **Generic Success Responses**: Always returns `200 OK` regardless of email status
- **Password Security**: Breach database validation + bcrypt hashing (cost 12) only for verified emails
- **Input Validation**: class-validator on both DTOs (SQL injection, XSS prevention)
- **Audit Logging**: Security events (registration_requested, account_created, set_password_failed)

### Error Handling

- **400 Bad Request**: Invalid email format, weak password (<12 chars, >128 chars, or found in breach database), missing fields
- **401 Unauthorized**: Invalid/expired registration token (set-password endpoint)
- **429 Too Many Requests**: Rate limit exceeded (IP or email threshold)

### Security Logging

Log security events following [003 - Logging](./003%20-%20Logging.md) patterns:

- **registration_requested**: Hash email for privacy, include IP
- **account_created**: Include userId (not email), include IP
- **set_password_failed**: Include failure reason and IP

## Limitations / Future Improvements

- **In-memory rate limiting**: Doesn't work across multiple servers, resets on restart (P3.4: upgrade to Redis for horizontal scaling)
- **Token reuse possible**: Same token can create account if first attempt fails (acceptable - idempotent operation)
- **24h token expiry**: User must complete within 24h or start over (could extend to 7 days)
- **No HIBP caching**: Each password check makes API request (could cache common breach results with TTL)
- **HIBP fail-open**: If HIBP API is unavailable, passwords are allowed without breach check (logged as `hibp_check_skipped` security event). Future: add `passwordVerifiedByHibp` flag to user entity to track and prompt password reset for unverified accounts
- **Set-password timing variance**: Response time differs based on whether account exists (~10ms) vs new account (~300ms for HIBP + bcrypt). Low risk: attacker needs valid token which already contains the email, so no enumeration value
