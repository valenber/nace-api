# Authentication Specification

## Overview

This application implements JWT-based authentication using Passport.js and NestJS. The system uses HttpOnly cookies for token storage and implements refresh token rotation for enhanced security. User credentials are hardcoded for initial development.

## Architecture

### Authentication Flow

**Login Process:**

1. Client sends POST `/auth/login` with username and password
2. LocalAuthGuard triggers Passport's LocalStrategy
3. LocalStrategy validates credentials via AuthService
4. AuthService generates access token (30min) and refresh token (7 days)
5. Server sets HttpOnly cookies for both tokens
6. Returns 200 OK with success message

**Token Refresh Process:**

1. Client sends POST `/auth/refresh` with refresh token cookie
2. Server validates refresh token
3. Server generates new access and refresh tokens (rotation)
4. Server sets new HttpOnly cookies
5. Returns 200 OK with success message

**Logout Process:**

1. Client sends POST `/auth/logout` with access token cookie
2. JwtAuthGuard validates access token
3. Server clears both token cookies
4. Returns 200 OK with success message

**Protected Endpoint Access:**

1. Client sends request with access token cookie
2. JwtAuthGuard validates access token via JwtStrategy
3. On success: request proceeds with user attached to `req.user`
4. On failure: 401 Unauthorized response

### Components

**Core Services:**

- **UserService**: Manages user data and provides lookup by username
- **AuthService**: Validates credentials and generates JWT tokens

**Strategies:**

- **LocalStrategy**: Validates username/password credentials
- **JwtStrategy**: Validates JWT access tokens from cookies

**Guards:**

- **LocalAuthGuard**: Protects login endpoint, triggers credential validation
- **JwtAuthGuard**: Protects authenticated endpoints, validates JWT tokens

**Controller:**

- **AuthController**: Exposes `/auth/login`, `/auth/refresh`, `/auth/logout` endpoints

## Security Model

### Token Management

- **Access tokens**: 30-minute expiration, stored in HttpOnly cookie
- **Refresh tokens**: 7-day expiration, stored in HttpOnly cookie
- **Token rotation**: New refresh token issued on each refresh request
- **Stateless**: Tokens are self-contained, no server-side storage

### Cookie Configuration

- `httpOnly: true` - Prevents JavaScript access (XSS protection)
- `secure: true` - HTTPS only (production)
- `sameSite: 'strict'` - CSRF protection
- Automatic inclusion in requests

### Security Considerations

- Passwords stored in plain text (development only - requires bcrypt implementation)
- Password field excluded from authentication responses
- Failed authentication returns 401 without revealing username/password validity
- Token rotation limits exposure window if refresh token is compromised
- Cannot revoke tokens before expiry (stateless design trade-off)

## API Endpoints

### POST /auth/login

Authenticates user and sets token cookies.

**Request:**

```json
{
  "username": "john",
  "password": "changeme"
}
```

**Response:** `200 OK`

```json
{
  "message": "Login successful"
}
```

**Cookies Set:**

- `access_token` (HttpOnly, 30min)
- `refresh_token` (HttpOnly, 7 days)

### POST /auth/refresh

Refreshes access token using refresh token (rotation).

**Request:** Requires `refresh_token` cookie

**Response:** `200 OK`

```json
{
  "message": "Tokens refreshed"
}
```

**Cookies Set:**

- New `access_token` (HttpOnly, 30min)
- New `refresh_token` (HttpOnly, 7 days)

### POST /auth/logout

Clears authentication cookies (requires authentication).

**Request:** Requires `access_token` cookie

**Response:** `200 OK`

```json
{
  "message": "Logout successful"
}
```

**Cookies Cleared:**

- `access_token`
- `refresh_token`

## Test Users

Two hardcoded users available for testing:

- john / changeme
- maria / guess

## Testing

Comprehensive E2E test suite covers:

**Login Endpoint:**

- Successful authentication sets both cookies
- Invalid password rejection (401)
- Invalid username rejection (401)
- Missing credentials rejection (401)

**Refresh Endpoint:**

- Successful token refresh with valid refresh token
- Missing refresh token rejection (401)
- Invalid refresh token rejection (401)

**Logout Endpoint:**

- Successful logout clears cookies
- Missing access token rejection (401)

## Usage Example

**Protecting an endpoint:**

```typescript
@Get('profile')
@UseGuards(JwtAuthGuard)
getProfile(@Request() req) {
  return req.user; // { id: 1, username: 'john' }
}
```

## Future Enhancements

- Replace hardcoded users with database storage
- Implement password hashing (bcrypt)
- Add database-backed refresh token storage for revocation
- Implement "logout everywhere" functionality
- Add session management UI
- Consider JWT blacklist for immediate revocation needs
