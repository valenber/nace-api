# API Keys Specification

## Overview

API keys for authenticating requests to protected endpoints (e.g., `/classify`). Keys are managed by authenticated users via the admin dashboard.

Two types of API keys are supported:
- **Secret keys**: For backend/server-side usage only (never exposed in frontend code)
- **Public keys**: For frontend/client-side usage with domain restrictions

## Key Format

### Secret Keys

- **Format:** `nace_sk_<16 random bytes as hex>`
- **Example:** `nace_sk_a3f8b2c1d4e5f6789012345678901234`
- **Prefix:** `nace_sk_` identifies as NACE secret key, enables secret scanning tools (GitHub, GitGuardian)
- **Entropy:** 128 bits (uniform distribution, no bias)
- **Usage:** Backend/server-side only, no origin restrictions

### Public Keys

- **Format:** `nace_pk_<16 random bytes as hex>`
- **Example:** `nace_pk_b4c9d3e2f5a6789012345678901234ab`
- **Prefix:** `nace_pk_` identifies as NACE public key
- **Entropy:** 128 bits (uniform distribution, no bias)
- **Usage:** Frontend/client-side usage with origin validation
- **Required:** Allowed origins must be configured (supports wildcards like `*.example.com`)

## Storage

- **Hash only:** Keys are SHA-256 hashed before storage, never stored in plain text
- **Hint:** Masked format stored for identification in dashboard (e.g., `nace_sk_****5678` or `nace_pk_****5678`)
- **Soft revoke:** Revoked keys retain `revoked_at` timestamp for audit trail
- **Key type:** Stored to distinguish between secret and public keys
- **Allowed origins:** JSON array of allowed origins for public keys (null for secret keys)

**Stored fields:** id, user_id, key_hash, key_hint, name, key_type, allowed_origins, created_at, revoked_at

## Authentication

Clients pass the key via `Authorization` header:

**Secret key example:**
```
Authorization: Bearer nace_sk_a3f8b2c1d4e5f6789012345678901234
```

**Public key example:**
```
Authorization: Bearer nace_pk_b4c9d3e2f5a6789012345678901234ab
Origin: https://app.example.com
```

**Important:** Public keys require the `Origin` header to be set and validated against the configured allowed origins. Browsers automatically include this header in cross-origin requests.

## Key Management

Users manage keys through authenticated dashboard endpoints:

| Action | Description                                 |
| ------ | ------------------------------------------- |
| Create | Generate new key, full key shown once. Supports both secret and public keys with optional allowed origins |
| List   | View all keys with hints, metadata, type, and allowed origins |
| Revoke | Disable key immediately, retained for audit |

**Creating a secret key (default):**
```json
POST /api-keys
{
  "name": "Backend API Key"
}
```

**Creating a public key:**
```json
POST /api-keys
{
  "name": "Frontend Public Key",
  "keyType": "public",
  "allowedOrigins": ["https://app.example.com", "https://*.example.com"]
}
```

**Note:**
- No update/rename - revoke and create new key instead
- Public keys must have at least one allowed origin
- Wildcard subdomains are supported (e.g., `https://*.example.com`)

## Access Control

| Endpoint Type             | Auth Method      |
| ------------------------- | ---------------- |
| Public API (`/classify`)  | Secret or public API key |
| Dashboard (`/api-keys/*`) | User JWT session |

### Key Type Access Differences

**Secret keys (`nace_sk_*`):**
- Can be used from anywhere (no origin restrictions)
- Must never be exposed in frontend code
- Suitable for backend/server-side usage

**Public keys (`nace_pk_*`):**
- Can only be used from configured allowed origins
- Safe to expose in frontend code
- Browsers automatically send Origin header in cross-origin requests
- Origin validation prevents unauthorized usage

All API keys have equal access to endpoints - no scopes or permissions per key.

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
- Optional key expiry (user-defined)
- Key-specific scopes/permissions for fine-grained access control
