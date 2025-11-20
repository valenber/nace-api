# Authentication Specification

## Overview

This application implements Passport-based local authentication following NestJS best practices. The system uses username/password credentials with hardcoded users for initial development.

## Architecture

**Authentication Flow:**

1. Client sends POST request to `/auth/login` with username and password
2. LocalAuthGuard triggers Passport's LocalStrategy
3. LocalStrategy validates credentials via AuthService
4. On success: 200 OK response with user object (without password)
5. On failure: 401 Unauthorized response

**Components:**

- **UserService**: Manages user data and provides lookup by username
- **AuthService**: Validates user credentials and strips sensitive data
- **LocalStrategy**: Passport strategy that invokes credential validation
- **LocalAuthGuard**: NestJS guard that triggers authentication process
- **AuthController**: Exposes `/auth/login` endpoint

## Security Model

- Passwords stored in plain text (development only)
- Password field excluded from authentication responses
- Failed authentication returns 401 without revealing whether username or password was invalid

## Test Users

Two hardcoded users available for testing:

- john / changeme
- maria / guess

## Testing

Comprehensive E2E test suite covers:

- Successful authentication with valid credentials
- Rejection of invalid passwords
- Rejection of invalid usernames
- Rejection of missing credentials
