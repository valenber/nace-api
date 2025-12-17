# Subscription Management

## Requirements

We manage the users' access to the service via a subscription model.

All users will automatically be assigned to a free tier subscription
when their account is created. This tier limit is 100 requests per month.

Subscription tier is linked to the user's account and shared among all API keys
belonging to that account.

## Implementation

### Data storage

Subscription metadata (tier, creation date) is stored in PostgreSQL. Usage counting is handled by Redis for performance—database writes on every API request would be too slow.

### Tier limits

Request limits per tier are stored in application config as a simple mapping (e.g., `free: 100`). This avoids a database read on every request. When paid tiers are added, this can be migrated to a database table with in-memory caching if dynamic limit changes are needed.

### Usage tracking

Each user's request count is stored in Redis using an atomic INCR operation. This avoids race conditions where concurrent requests could bypass the limit due to stale reads.

The Redis key uses a TTL (time-to-live) set to expire at the end of the user's billing period. When the key expires, the counter automatically resets to zero for the new period.

### Billing period calculation

Each user has a rolling monthly billing period starting from their subscription creation date. For example, a user who signed up on January 15th has billing periods of Jan 15 - Feb 14, Feb 15 - Mar 14, and so on.

The TTL for the Redis counter is calculated as the time remaining until the current billing period ends.

### Rate limit enforcement

A NestJS guard checks usage before processing protected requests:

1. Increment the Redis counter (atomic operation)
2. If the new count exceeds the tier limit, reject the request
3. Otherwise, allow the request to proceed

If Redis is unavailable, requests are allowed through (fail-open). This is acceptable for the free tier where the failure mode is "users get free requests" rather than "paying users are blocked."
