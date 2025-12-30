# OWASP Top 10 2025 Security Assessment

**Application:** NACE API (NestJS)
**Assessment Date:** December 30, 2025
**OWASP Version:** Top 10 2025

---

## Executive Summary

This assessment evaluates the NACE API against the OWASP Top 10 2025 security vulnerabilities. The application demonstrates **strong foundational security practices** including proper password hashing, JWT algorithm pinning, rate limiting, and input validation. However, several issues require attention, particularly around **logging sensitive data**, **silent security control failures**, and **vulnerable dependencies**.

### Risk Summary

| Severity | Count |
| -------- | ----- |
| Critical | 0     |
| High     | 2     |
| Medium   | 3     |
| Low      | 4     |

---

## Findings by OWASP Category

### A01:2025 - Broken Access Control

**Overall Status:** Mostly Secure

#### Finding A01-1: Refresh Token Doesn't Verify User Active Status

- **Severity:** MEDIUM
- **Location:** `src/auth/auth.controller.ts:187-238`
- **Description:** The `/auth/refresh` endpoint validates the refresh token but doesn't check if the user's `isActive` flag is still true. A deactivated user could continue generating new access tokens.
- **Impact:** Account takeover persists even after account deactivation if attacker has refresh token.
- **Recommendation:** Add `user.isActive` check in the refresh endpoint before issuing new tokens.

#### Strengths

- Proper JWT audience and issuer validation (`src/auth/jwt.strategy.ts:21-23`)
- API key hashing with SHA-256, never storing plaintext (`src/api-keys/api-keys.service.ts:16-27`)
- Subscription usage guards enforce per-user limits (`src/subscription/subscription-usage.guard.ts`)
- Secure cookie configuration with httpOnly, secure, sameSite: strict

---

### A02:2025 - Security Misconfiguration

**Overall Status:** Mostly Secure

#### Finding A02-1: Health Endpoint Exposes Service Status

- **Severity:** MEDIUM
- **Location:** `src/health/health.controller.ts:7-25`
- **Description:** The `/health` endpoint publicly exposes database, Redis, and OpenAI service status without authentication. This provides reconnaissance information to attackers.
- **Recommendation:** Move detailed health checks behind authentication or expose only a simple "up/down" status publicly.

#### Finding A02-2: Missing HSTS Header Configuration

- **Severity:** LOW
- **Location:** `src/main.ts:111`
- **Description:** While Helmet middleware is enabled, HSTS (HTTP Strict Transport Security) is not explicitly configured with recommended settings.
- **Recommendation:** Configure Helmet with HSTS:
  ```typescript
  app.use(
    helmet({
      hsts: { maxAge: 31536000, includeSubDomains: true },
    }),
  );
  ```

#### Strengths

- Helmet middleware enabled globally
- CORS properly configured with origin validation in production
- Environment validation with Zod ensures required secrets are set
- ValidationPipe with whitelist prevents mass assignment

---

### A03:2025 - Software Supply Chain Failures

**Overall Status:** Needs Attention

#### Finding A03-1: Vulnerable Transitive Dependency in drizzle-kit

- **Severity:** LOW
- **Location:** `package.json` (devDependency) → transitive dependency
- **CVE:** GHSA-67mh-4wv8-2f99 (esbuild)
- **CVSS:** 5.3 (Moderate)
- **Description:** The `drizzle-kit@0.31.8` dev dependency includes `@esbuild-kit/core-utils@3.3.2` which pins `esbuild@0.18.20` (vulnerable, needs > 0.24.2). The direct esbuild dependency (0.25.12) is not affected.
- **Impact:** Development environment only - attackers could potentially read responses from the dev server. Note: `@esbuild-kit` is a deprecated package that drizzle-kit hasn't fully migrated away from yet.
- **Recommendation:**
  - Monitor drizzle-kit releases for updates that remove @esbuild-kit dependency
  - Optionally add npm override in package.json to force newer esbuild:
    ```json
    "overrides": {
      "@esbuild-kit/core-utils": {
        "esbuild": "^0.25.0"
      }
    }
    ```

#### Strengths

- `package-lock.json` present with integrity hashes
- Application dependencies pinned to exact versions (no caret/tilde)
- Zod schema validates environment variables at startup

---

### A04:2025 - Cryptographic Failures

**Overall Status:** Secure

#### Strengths

- Bcrypt with 12 salt rounds for password hashing (`src/auth/password.service.ts:6`)
- JWT secret minimum 32 characters enforced (`src/config.ts:27`)
- API keys generated with cryptographically secure `randomBytes(16)` (`src/api-keys/api-keys.service.ts:17`)
- SHA-256 for API key storage hashing
- HIBP uses k-anonymity (only sends 5-char SHA1 prefix, never full hash)

---

### A05:2025 - Injection

**Overall Status:** Mostly Secure

#### Finding A05-1: Raw SQL in Embedding Query

- **Severity:** LOW
- **Location:** `src/nace/nace.service.ts:40-50`
- **Description:** Uses `sql.raw()` to inject embedding vector into query. While embeddings come from OpenAI (not user input), this pattern could be dangerous if the data source changes.
  ```typescript
  ORDER BY embedding <=> ${sql.raw(`'[${embedding.join(',')}]'`)}::vector
  ```
- **Recommendation:** Use parameterized queries or pgvector's native binding support.

#### Strengths

- Drizzle ORM uses parameterized queries throughout
- Global ValidationPipe with whitelist prevents unexpected input
- DTOs enforce string length limits (e.g., 10-256 chars for classification text)
- Input sanitization through class-validator decorators

---

### A06:2025 - Insecure Design

**Overall Status:** Secure

#### Strengths

- Global rate limiting with Redis backend (200 req/min default)
- Per-endpoint throttling for sensitive operations:
  - Registration: 3/hour
  - Login: 5/minute
  - Refresh: 10/minute
- Subscription-based usage limits per user
- Request body size limited to 10kb globally
- Input length constraints on all DTOs

---

### A07:2025 - Authentication Failures

**Overall Status:** Needs Improvement

#### Finding A07-1: HIBP Failure Silently Allows Weak Passwords

- **Severity:** HIGH
- **Location:** `src/auth/hibp.service.ts:52-68`
- **Description:** When the Have I Been Pwned API is unavailable (timeout, network error), the service logs a warning but allows the password to be set. Users could register with known-breached passwords during outages.
  ```typescript
  catch (error) {
    // ... logs error and warning
    // No error thrown - allows weak password
  }
  ```
- **Impact:** Compromised passwords accepted during HIBP service unavailability.
- **Recommendation:**
  - Option A: Fail closed - require HIBP check to pass
  - Option B: Use cached list of top breached passwords as fallback
  - Option C: Queue password for async re-validation

#### Finding A07-2: No Account-Level Lockout

- **Severity:** MEDIUM
- **Location:** `src/auth/auth.controller.ts:144-185`
- **Description:** Rate limiting is per-IP only. Distributed brute force attacks from multiple IPs can bypass rate limits targeting a single account.
- **Recommendation:** Implement account-level lockout (e.g., 30-minute lock after 5 failed attempts).

#### Finding A07-3: No Password Reset Functionality

- **Severity:** LOW
- **Location:** N/A
- **Description:** No forgot-password/reset endpoint exists. Users locked out of accounts have no recovery path.
- **Recommendation:** Implement secure password reset via email token.

#### Finding A07-4: No Multi-Factor Authentication

- **Severity:** LOW
- **Location:** N/A
- **Description:** Authentication relies solely on email/password.
- **Recommendation:** Consider adding TOTP-based MFA for enhanced security.

#### Strengths

- Strong password policy (12-128 characters)
- Timing attack prevention with dummy hash comparison
- HIBP breach checking (when service is available)
- Secure cookie-based token storage
- JWT algorithm pinning prevents algorithm substitution attacks

---

### A08:2025 - Software and Data Integrity Failures

**Overall Status:** Secure

#### Strengths

- JWT tokens signed with HS256, algorithm explicitly whitelisted
- Refresh tokens validated before issuing new access tokens
- No deserialization of untrusted data
- Email templates validated at startup

---

### A09:2025 - Security Logging and Alerting Failures

**Overall Status:** Needs Attention

#### Finding A09-1: Entire Request Object Logged

- **Severity:** HIGH
- **Location:** `src/email/guards/email-throttler.guard.ts:18`
- **Description:** When email is missing from request, the entire `req` object is logged to security logs. This can capture passwords, tokens, and other sensitive data.
  ```typescript
  logSecurity.error({
    event: 'email_missing_in_request',
    context: { source: 'EmailThrottlerGuard', req }, // DANGEROUS
  });
  ```
- **Impact:** Sensitive credentials may be written to log files.
- **Recommendation:** Log only specific, sanitized fields:
  ```typescript
  context: {
    source: 'EmailThrottlerGuard',
    ip: req.ip,
    method: req.method,
    path: req.path
  }
  ```

#### Strengths

- Separate security log stream with 30-day retention
- Well-defined security events (login_success, login_failed, account_created, etc.)
- Rate limit exceeded events logged
- API key operations tracked
- No stack traces exposed in HTTP responses

---

### A10:2025 - Mishandling of Exceptional Conditions

**Overall Status:** Mostly Secure

#### Finding A10-1: Stack Traces in Server Logs

- **Severity:** LOW
- **Location:** `src/common/filters/http-exception.filter.ts:38-52`
- **Description:** Full stack traces are logged for 500 errors. While not exposed to clients, these logs could leak internal file paths if log files are compromised.
- **Recommendation:** Consider logging only error messages in production, with stack traces in development only.

#### Strengths

- Global HttpExceptionFilter handles all errors consistently
- Generic error messages returned to clients (no stack trace exposure)
- Bootstrap error handling with graceful shutdown
- Health indicators fail silently without exposing details

---

## Recommendations Priority

### Immediate (High Severity)

1. **Fix request logging** - Remove `req` object from security logs in `email-throttler.guard.ts`
2. **Handle HIBP failures securely** - Either fail closed or implement fallback validation

### Short-term (Medium Severity)

3. **Add user.isActive check** to refresh token endpoint
4. **Implement account-level lockout** after failed login attempts
5. **Restrict health endpoint** - authenticate or minimize exposed information

### Long-term (Low Severity)

6. Configure HSTS header in Helmet
7. Implement password reset functionality
8. Consider adding MFA support
9. Parameterize embedding queries in NACE service
10. **Monitor drizzle-kit** for updates that remove deprecated @esbuild-kit (or use npm overrides)

---

## Files Analyzed

| Area           | Files                               |
| -------------- | ----------------------------------- |
| Authentication | `src/auth/*.ts` (12 files)          |
| API Keys       | `src/api-keys/*.ts`                 |
| Configuration  | `src/config.ts`, `src/main.ts`      |
| Database       | `src/database/*.ts`                 |
| Error Handling | `src/common/filters/*.ts`           |
| Health         | `src/health/**/*.ts`                |
| Logging        | `src/logger/*.ts`                   |
| Email          | `src/email/**/*.ts`                 |
| User           | `src/user/*.ts`                     |
| Dependencies   | `package.json`, `package-lock.json` |

---

## References

- [OWASP Top 10 2025](https://owasp.org/Top10/2025/)
- [GHSA-67mh-4wv8-2f99 (esbuild vulnerability)](https://github.com/advisories/GHSA-67mh-4wv8-2f99)
- [Have I Been Pwned API](https://haveibeenpwned.com/API/v3)
