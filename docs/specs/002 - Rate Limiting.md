# Rate Limiting

## Overview

Rate limiting protects the API from abuse and brute force attacks by restricting the number of requests a client can make within a time window. The implementation uses `@nestjs/throttler` with Redis storage for distributed rate limiting across multiple server instances.

## Strategy

Different endpoints have different rate limits based on their security risk and tracking method.

### Global Default

- **Limit**: 100 requests per minute
- **Tracking**: By IP address
- **Applies to**: All endpoints unless overridden

### Authentication Endpoints

| Endpoint | Limit | Window | Tracking | Rationale |
| -------- | ----- | ------ | -------- | --------- |
| `POST /auth/login` | 5 | 1 min | IP | Brute force protection |
| `POST /auth/refresh` | 10 | 1 min | IP | Token refresh abuse |
| `POST /auth/logout` | 100 | 1 min | IP | Low risk (global default) |
| `POST /auth/register` | 3 | 1 hour | Email (hashed) | Registration abuse |
| `POST /auth/set-password` | 3 | 1 hour | IP | Account creation abuse |

### API Endpoints

| Endpoint | Limit | Window | Tracking | Rationale |
| -------- | ----- | ------ | -------- | --------- |
| `POST /classify` | 60 | 1 min | API key | Per-key usage control |

## Tracking Methods

Rate limits are tracked differently depending on the endpoint:

- **IP address**: Default for most endpoints. Extracted from request headers.
- **Email (hashed)**: For registration endpoints. Email is hashed for privacy before use as tracking key.
- **API key**: For API endpoints. Each API key has its own rate limit bucket.

## Configuration

Rate limits and Redis connection are configurable via environment variables:

```env
# Redis connection (required for production)
REDIS_URL=rediss://default:xxx@your-redis-host:6379

# Global settings
THROTTLE_TTL=60000                # Time window in ms (default: 1 minute)
THROTTLE_LIMIT=100                # Global limit (default: 100 per window)

# Auth endpoint limits
THROTTLE_LOGIN_LIMIT=5            # /auth/login (default: 5)
THROTTLE_REFRESH_LIMIT=10         # /auth/refresh (default: 10)

# API endpoint limits
API_RATE_LIMIT_PER_MINUTE=60      # /classify per API key (default: 60)
```

**Note:** When `REDIS_URL` is not set, the application falls back to in-memory storage. This is suitable for local development but not for production deployments with multiple instances.

## Storage

- **Type**: Redis (any Redis 6+ compatible service)
- **Scope**: Distributed across all server instances
- **Persistence**: Survives server restarts
- **Fallback**: In-memory for local development

Recommended providers: Upstash (serverless), Redis Cloud, or self-hosted Redis.

## Error Response

When rate limit is exceeded:

**Status Code**: `429 Too Many Requests`

**Headers**:

```
X-RateLimit-Limit: <limit>
X-RateLimit-Remaining: <remaining>
X-RateLimit-Reset: <seconds until reset>
```

## Security Benefits

1. **Brute Force Protection**: Limits password guessing attempts
2. **DoS Mitigation**: Prevents overwhelming the server
3. **Resource Protection**: Limits API abuse
4. **Cost Control**: Prevents excessive resource consumption

## Future Improvements

- Implement sliding window algorithm for more precise limiting
- Monitor and alert on rate limit violations
