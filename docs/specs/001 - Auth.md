# Authentication Specification

## Overview

JWT-based authentication using Passport.js and NestJS with email-based login, bcrypt password hashing, and HttpOnly cookie storage.

## Implementation

### Authentication Flow

1. **Login**: POST `/auth/login` with email/password → validates with bcrypt → returns JWT tokens in HttpOnly cookies
2. **Refresh**: POST `/auth/refresh` with refresh token cookie → rotates tokens → returns new cookies
3. **Logout**: POST `/auth/logout` with access token cookie → clears cookies
4. **Protected Routes**: JwtAuthGuard validates access token from cookie

### Components

- **User Management**: Database queries via Drizzle ORM (Neon PostgreSQL)
- **Credential Validation**: Email/password verification with bcrypt
- **Token Management**: JWT generation and validation
- **Route Protection**: Guards for login endpoint and authenticated routes

### Database

**Users table** (Neon PostgreSQL):

- UUID primary keys (non-enumerable)
- Email (unique)
- Password hash (bcrypt)
- Active/verified flags
- Timestamps (created, updated, last login)

### Security Features

- **Passwords**: bcrypt with salting
- **Tokens**: Access (30min), Refresh (7 days), rotation on refresh
- **Cookies**: HttpOnly, SameSite=strict, Secure (production)
- **Rate Limiting**: 5 login/min, 10 refresh/min per IP
- **Headers**: Helmet (CSP, XSS protection, etc.)
- **Logging**: Structured JSON logs with security events
- **JWT Secret**: Validated on startup (production check)

## Limitations / Future Improvements

- **No input validation**: Missing class-validator DTOs (SQL injection risk via ORM gaps)
- **No CAPTCHA**: Vulnerable to automated login attacks
- **No account lockout**: Can't stop distributed brute force across IPs
- **No password policy**: Weak passwords accepted
- **Stateless tokens**: Cannot revoke before expiry (no token blacklist)
- **In-memory rate limiting**: Doesn't work across multiple servers
- **No CORS**: Accepts requests from any origin
- **No MFA**: Single factor authentication only
- **No session management UI**: Cannot view/revoke active sessions
