# Rate Limiting

## Overview

Rate limiting protects the API from abuse and brute force attacks by restricting the number of requests a client can make within a time window. The implementation uses `@nestjs/throttler` with in-memory storage.

## Strategy

Different endpoints have different rate limits based on their security risk:

### Global Default

- **Limit**: 100 requests per minute
- **Applies to**: All endpoints unless overridden
- **Purpose**: General API protection

### Authentication Endpoints

#### POST /auth/login

- **Limit**: 5 requests per minute per IP
- **Rationale**: Most vulnerable to brute force password attacks
- **Response**: 429 Too Many Requests after limit exceeded

#### POST /auth/refresh

- **Limit**: 10 requests per minute per IP
- **Rationale**: Moderate protection for token refresh abuse
- **Response**: 429 Too Many Requests after limit exceeded

#### POST /auth/logout

- **Limit**: Uses global default (100/min)
- **Rationale**: Low security risk

## Configuration

Rate limits are configurable via environment variables:

```env
# Time window in milliseconds
THROTTLE_TTL=60000                # Default: 60000 (1 minute)

# Global rate limit
THROTTLE_LIMIT=100                # Default: 100 requests per TTL

# Login endpoint limit
THROTTLE_LOGIN_LIMIT=5            # Default: 5 requests per TTL

# Refresh endpoint limit
THROTTLE_REFRESH_LIMIT=10         # Default: 10 requests per TTL
```

## Implementation Details

### Storage

- **Type**: In-memory
- **Scope**: Single server instance
- **Persistence**: Resets on server restart
- **Tracking**: By IP address

### Limitations

- Does not work across multiple server instances (horizontal scaling)
- Rate limit counters reset when the server restarts
- For production with multiple instances, consider Redis-backed storage

## Error Response

When rate limit is exceeded:

**Status Code**: `429 Too Many Requests`

**Headers**:

```
X-RateLimit-Limit: <limit>
X-RateLimit-Remaining: <remaining>
X-RateLimit-Reset: <reset_time>
```

## Testing

Rate limiting behavior is tested in E2E tests:

- Verifies login endpoint blocks after 5 attempts
- Verifies refresh endpoint blocks after 10 attempts
- Confirms 429 status code is returned

## Security Benefits

1. **Brute Force Protection**: Limits password guessing attempts
2. **DoS Mitigation**: Prevents overwhelming the server
3. **Resource Protection**: Limits API abuse
4. **Cost Control**: Prevents excessive resource consumption

## Future Improvements

- Implement Redis-backed storage for distributed rate limiting
- Implement sliding window algorithm for more precise limiting
- Monitor and alert on rate limit violations
