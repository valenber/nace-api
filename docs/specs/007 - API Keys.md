# API Keys Specification

## Overview

Secret API keys for authenticating machine-to-machine requests to protected endpoints (e.g., `/classify`). Keys are managed by authenticated users via the admin dashboard.

## Key Format

- **Format:** `nace_sk_<16 random bytes as hex>`
- **Example:** `nace_sk_a3f8b2c1d4e5f6789012345678901234`
- **Prefix:** `nace_sk_` identifies as NACE secret key, enables secret scanning tools (GitHub, GitGuardian)
- **Entropy:** 128 bits (uniform distribution, no bias)

## Storage

- **Hash only:** Keys are SHA-256 hashed before storage, never stored in plain text
- **Hint:** Masked format stored for identification in dashboard (e.g., `nace_sk_****5678`)
- **Soft revoke:** Revoked keys retain `revoked_at` timestamp for audit trail

**Stored fields:** id, user_id, key_hash, key_hint, name, created_at, revoked_at

## Authentication

Clients pass the key via `Authorization` header:

```
Authorization: Bearer nace_sk_a3f8b2c1d4e5f6789012345678901234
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

## Design Decisions

### No Row Level Security (RLS)

Considered PostgreSQL RLS to enforce user isolation at database level. Decided against because:

- **Already protected:** Application layer enforces `user_id` filtering via JWT-authenticated requests
- **Complexity cost:** Requires setting connection context (`app.user_id`) per request, complicates connection pooling and Drizzle ORM integration
- **Debugging opacity:** RLS silently returns empty results vs explicit errors
- **Single-app architecture:** RLS provides more value in multi-tenant/multi-app scenarios

Revisit if moving to multi-tenant model or adding additional database clients.

## Future Improvements

- Daily rate limiting (300/day) - requires Redis for persistent counting across restarts
- Rate limit headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`) to inform clients
- Publishable keys with domain restrictions for frontend usage
- Optional key expiry (user-defined)
