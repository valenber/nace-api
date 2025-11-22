# Defense in Depth - Security Strategy

## Overview

Defense in depth is a layered security approach where multiple independent security controls are implemented to protect against attacks. If one layer fails, others continue to provide protection.

## Current Security Layers

### ✅ Layer 1: Rate Limiting
**Status**: Implemented
**Protection**: Limits request frequency per IP address
- Global: 100 requests/minute
- Login: 5 requests/minute
- Refresh: 10 requests/minute

**Mitigates**:
- Brute force attacks
- DoS/DDoS attempts
- API abuse

**Limitations**:
- Fixed window algorithm (allows bursts at window boundaries)
- In-memory storage (doesn't work across multiple servers)
- Can be bypassed with distributed attacks (many IPs)

### ✅ Layer 2: Security Headers (Helmet)
**Status**: Implemented
**Protection**: HTTP security headers

**Headers**:
- Content-Security-Policy
- X-Frame-Options
- X-Content-Type-Options
- Strict-Transport-Security
- Referrer-Policy

**Mitigates**:
- XSS attacks
- Clickjacking
- MIME sniffing
- SSL stripping

### ✅ Layer 3: HttpOnly Cookies
**Status**: Implemented
**Protection**: JWT tokens stored in HttpOnly cookies

**Mitigates**:
- XSS token theft
- JavaScript-based attacks

**Features**:
- SameSite=strict (CSRF protection)
- Secure flag in production
- Token rotation on refresh

## Planned Security Layers

### ⏳ Layer 4: Account Lockout
**Status**: Planned
**Priority**: High

**Implementation**:
- Lock account after N failed login attempts (default: 5)
- Lockout duration: 15-30 minutes
- Unlock via email verification link
- Store lockout state in database

**Configuration**:
```env
ACCOUNT_LOCKOUT_ENABLED=true
ACCOUNT_LOCKOUT_ATTEMPTS=5
ACCOUNT_LOCKOUT_DURATION=1800000  # 30 minutes in ms
```

**Benefits**:
- Protects against distributed brute force (multiple IPs)
- Prevents credential stuffing
- Complements rate limiting
- More effective than rate limiting alone

**Considerations**:
- Risk of DoS (attacker locks out legitimate users)
- Mitigation: Use CAPTCHA before lockout, email unlock option

### ⏳ Layer 5: Password Hashing
**Status**: Planned
**Priority**: Critical

**Current State**: ⚠️ Passwords stored in plain text (hardcoded test users)

**Implementation**:
- Use bcrypt for password hashing (cost factor: 12)
- Alternative: Argon2id (more modern, OWASP recommended)
- Hash on registration/password change
- Verify during login

**Benefits**:
- Protects passwords if database is breached
- Industry standard security practice
- Required for production

### ⏳ Layer 6: Strong Password Policy
**Status**: Planned
**Priority**: High

**Requirements**:
- Minimum length: 12 characters
- Complexity: Mix of uppercase, lowercase, numbers, symbols
- Reject common passwords (check against top 10,000)
- Reject passwords found in breaches (HIBP API)
- Password strength meter on UI

**Configuration**:
```env
PASSWORD_MIN_LENGTH=12
PASSWORD_REQUIRE_UPPERCASE=true
PASSWORD_REQUIRE_LOWERCASE=true
PASSWORD_REQUIRE_NUMBERS=true
PASSWORD_REQUIRE_SYMBOLS=true
PASSWORD_REJECT_COMMON=true
```

**Benefits**:
- Makes brute force impractical (even offline)
- Reduces credential stuffing success rate
- Forces users to create secure passwords

### ⏳ Layer 7: Multi-Factor Authentication (MFA)
**Status**: Planned
**Priority**: Medium

**Options**:
1. **TOTP (Time-based One-Time Password)**
   - Apps: Google Authenticator, Authy, 1Password
   - Standard: RFC 6238
   - Library: `@otplib/preset-default`

2. **SMS/Email Codes**
   - Send 6-digit code via SMS or email
   - Less secure than TOTP (SIM swapping, email compromise)
   - Better than no MFA

3. **Backup Codes**
   - One-time use codes for account recovery
   - Store hashed in database

**Implementation**:
- Optional MFA during registration
- Enforce MFA for admin accounts
- Graceful degradation if MFA service unavailable

**Benefits**:
- Renders credential stuffing ineffective
- Protects against password breaches
- Compliance requirement for many industries

### ⏳ Layer 8: CAPTCHA Integration
**Status**: Planned
**Priority**: Medium

**Trigger Conditions**:
- After 3 failed login attempts
- On registration
- On password reset request

**Options**:
- Google reCAPTCHA v3 (invisible, score-based)
- hCaptcha (privacy-focused alternative)
- Cloudflare Turnstile (new, privacy-focused)

**Benefits**:
- Prevents automated attacks
- Stops bots while allowing humans
- Balances security and UX

**Considerations**:
- Privacy concerns (Google tracking)
- Accessibility (visual challenges)
- User friction

### ⏳ Layer 9: Anomaly Detection
**Status**: Planned
**Priority**: Low

**Tracked Metrics**:
- Login time patterns (unusual hours)
- Geolocation (new country/city)
- Device fingerprinting (new device)
- IP address changes
- Velocity (rapid successive logins)

**Actions**:
- Flag suspicious logins
- Require additional verification (email code, MFA)
- Notify user of unusual activity
- Log for security review

**Implementation**:
- Store login history in database
- Use ML models for pattern recognition
- Integrate with services like MaxMind GeoIP

### ⏳ Layer 10: Breach Monitoring
**Status**: Planned
**Priority**: Medium

**Integration**:
- Have I Been Pwned (HIBP) API
- Check email on registration
- Check password hash (k-Anonymity)
- Periodic checks for existing accounts

**Actions**:
- Warn user if email in known breach
- Reject compromised passwords
- Force password reset if breach detected
- Notify users of new breaches

**Privacy**:
- Use k-Anonymity (send first 5 chars of hash only)
- No plaintext passwords sent to API

### ⏳ Layer 11: Input Validation
**Status**: Planned
**Priority**: High

**Implementation**:
- Use `class-validator` and `class-transformer`
- Define DTOs (Data Transfer Objects)
- Validate all request inputs
- Sanitize inputs to prevent injection

**Example**:
```typescript
class LoginDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(50)
  username: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password: string;
}
```

**Benefits**:
- Prevents injection attacks (SQL, NoSQL, Command)
- Validates data types and formats
- Rejects malformed requests
- Better error messages

### ⏳ Layer 12: CORS Configuration
**Status**: Planned
**Priority**: High

**Current State**: ⚠️ No CORS configured (accepts all origins)

**Implementation**:
```typescript
app.enableCors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
});
```

**Benefits**:
- Prevents unauthorized cross-origin requests
- Required for production APIs with web frontends
- Protects against CSRF when combined with SameSite cookies

### ⏳ Layer 13: Logging & Monitoring
**Status**: Planned
**Priority**: Medium

**Log Events**:
- Failed login attempts (IP, username, timestamp)
- Successful logins (IP, user ID, timestamp)
- Rate limit violations
- Account lockouts
- Suspicious activity
- Errors and exceptions

**Tools**:
- Winston or Pino for structured logging
- ELK Stack (Elasticsearch, Logstash, Kibana) for analysis
- Sentry for error tracking
- Prometheus + Grafana for metrics

**Alerts**:
- Spike in failed logins
- Multiple lockouts
- Rate limit violations
- Unusual access patterns

## Priority Implementation Order

1. **Critical** (Do First):
   - Password hashing (bcrypt/Argon2)
   - Input validation (class-validator)
   - CORS configuration

2. **High** (Do Soon):
   - Account lockout
   - Strong password policy
   - Logging & monitoring

3. **Medium** (Plan For):
   - Multi-Factor Authentication (MFA)
   - CAPTCHA integration
   - Breach monitoring (HIBP)

4. **Low** (Nice to Have):
   - Anomaly detection
   - Advanced ML-based security

## Testing Strategy

Each layer should have:
- Unit tests for core logic
- E2E tests for integration
- Security tests (penetration testing)
- Performance tests (impact on response time)

## Compliance Considerations

Many security layers are required for compliance:
- **GDPR**: Data protection, breach notification
- **PCI DSS**: Strong passwords, MFA, encryption
- **SOC 2**: Access controls, monitoring, logging
- **HIPAA**: Authentication, encryption, audit logs

## Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [NIST Password Guidelines](https://pages.nist.gov/800-63-3/sp800-63b.html)
- [Have I Been Pwned API](https://haveibeenpwned.com/API/v3)
