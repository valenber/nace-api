# API Keys Specification

## Overview

Secret API keys for authenticating machine-to-machine requests to protected endpoints (e.g., `/classify`). Keys are managed by authenticated users via the admin dashboard.

## Key Format

- **Format:** `nace_sk_<32 random bytes as base62>`
- **Example:** `nace_sk_7Kx9mPqR2vN5tYwL8jHg3cBf6dAs4eZu`
- **Prefix:** `nace_sk_` identifies as NACE secret key, enables secret scanning tools (GitHub, GitGuardian)

## Storage

- **Hash only:** Keys are SHA-256 hashed before storage, never stored in plain text
- **Hint:** Last 4 characters stored for identification in dashboard
- **Soft revoke:** Revoked keys retain `revoked_at` timestamp for audit trail

**Stored fields:** id, user_id, key_hash, key_hint, name, created_at, revoked_at

## Authentication

Clients pass the key via `Authorization` header:

```
Authorization: Bearer nace_sk_7Kx9mPqR2vN5tYwL8jHg3cBf6dAs4eZu
```

## Key Management

Users manage keys through authenticated dashboard endpoints:

| Action | Description                                 |
| ------ | ------------------------------------------- |
| Create | Generate new key, full key shown once       |
| List   | View all keys with hints and metadata       |
| Revoke | Disable key immediately, retained for audit |

**Note:** No update/rename - revoke and create new key instead.

## Access Control

| Endpoint Type             | Auth Method      |
| ------------------------- | ---------------- |
| Public API (`/classify`)  | API key          |
| Dashboard (`/api-keys/*`) | User JWT session |

All API keys have equal access - no scopes or permissions per key.

## Rate Limiting

Per-key limits (configurable via environment):

| Limit               | Default |
| ------------------- | ------- |
| Requests per minute | 60      |
| Requests per day    | 300     |

Response: `429 Too Many Requests` with `retry_after` in body.

## Security

- **Expiry:** None - users revoke manually when needed
- **Revocation:** Immediate effect, key remains in database for audit
- **Rotation:** Manual process - create new key, update integration, revoke old key
- **Logging:** Never log full key, only key's id
- **Validation:** Constant-time hash comparison to prevent timing attacks

## Future Improvements

- Rate limit headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`) to inform clients
- Publishable keys with domain restrictions for frontend usage
- Optional key expiry (user-defined)
