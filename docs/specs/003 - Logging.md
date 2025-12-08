# Logging Specification

## Overview

This application uses **Pino** for structured logging with date-based log rotation. Logs are written to local files in JSON format for easy parsing and analysis, with separate files for different log types and security events.

## Architecture

### Logging Library

- **Pino**: High-performance, structured JSON logger
- **rotating-file-stream**: Date-based log rotation with compression
- **pino-pretty**: Development-only pretty printing (console)

### Log Files

Logs are stored in the `logs/` directory with ISO date format:

```
logs/
  app-2025-11-22.log          # All logs (info, warn, error)
  error-2025-11-22.log        # Errors only
  security-2025-11-22.log     # Security events (auth, rate limits)
  app-2025-11-21.log.gz       # Previous day (compressed)
  error-2025-11-21.log.gz
  security-2025-11-21.log.gz
```

### Rotation Policy

- **Frequency**: Daily at midnight (UTC)
- **Retention**: 30 days (exactly 30 files)
- **Compression**: gzip (applied to rotated files)
- **Format**: ISO date pattern `YYYY-MM-DD`

**No size-based rotation** - relies on daily rotation only for predictable retention.

## Log Levels

- **error**: Application errors, uncaught exceptions, 5xx errors
- **warn**: Security warnings, 4xx errors, rate limit violations
- **info**: Normal operations, auth events, app lifecycle
- **debug**: Disabled in production (set via `LOG_LEVEL` env var)

## Event Structure

All events follow a structured JSON format:

**Standard fields** (top-level, queryable):

- `level` - Log level (info, warn, error)
- `time` - ISO 8601 timestamp
- `event` - Event type identifier
- `ip` - Client IP address (when available)
- `userId` - User ID (when applicable)
- `anomaly` - Boolean flag for situations that shouldn't be happening

**Context field** (event-specific data):

- `context` - Object containing event-specific details (reason, error, etc.)

**Example:**

```json
{
  "level": "warn",
  "time": "2025-11-22T14:32:01.234Z",
  "event": "login_failed",
  "ip": "192.168.1.1",
  "context": { "reason": "invalid_credentials" }
}
```

## Event Categories

Events are grouped into four categories, each with typed helpers in `logger.config.ts`:

| Category     | Logger        | Destination        | Purpose                      |
| ------------ | ------------- | ------------------ | ---------------------------- |
| **System**   | `logSystem`   | app.log            | App lifecycle, config errors |
| **Request**  | `logRequest`  | app.log, error.log | HTTP errors (4xx, 5xx)       |
| **Auth**     | `logAuth`     | security.log       | Authentication events        |
| **Security** | `logSecurity` | security.log       | Audit events, rate limits    |

Event names are defined as TypeScript literal unions in `log-events.types.ts` for compile-time validation.

## Configuration

**Environment Variables**:

```env
# Log level (debug, info, warn, error)
LOG_LEVEL=info              # Default: info

# Node environment affects console output
NODE_ENV=production         # production | development
```

**Modes**:

- **Development**: Logs to console (pretty) + files
- **Production**: Logs to files only (JSON)

## Retention

Logs are automatically deleted after 30 days by rotating-file-stream.

## Security Considerations

### What NOT to Log

- Passwords (plain or hashed)
- JWT tokens (full token values)
- Session IDs
- Credit card numbers
- API keys / secrets

### What to Log

- User IDs (for audit trail)
- IP addresses
- Event types
- Timestamps
- Error messages (sanitized)
- Request paths

## Future Enhancements

- HTTP request logging middleware (track all API calls)
- Performance metrics (response time tracking)
- Log forwarding to external services (optional)
- Log aggregation for multi-instance deployments
- Automated anomaly detection
- Dashboard for log visualization

---

## Appendix: Log Operations

### Discovering Events

To see all event types currently logged:

```bash
# List all unique security events
cat logs/security-*.log | jq -r '.event' | sort -u

# List all application events
cat logs/app-*.log | jq -r '.event' | sort -u

# Count events by type
cat logs/app-*.log | jq -r '.event' | sort | uniq -c | sort -rn
```

### Viewing Logs

```bash
# View today's logs (all)
cat logs/app-$(date +%Y-%m-%d).log | jq '.'

# View today's security events
cat logs/security-$(date +%Y-%m-%d).log | jq '.'

# View today's errors
cat logs/error-$(date +%Y-%m-%d).log | jq '.'

# Follow logs in real-time (pretty)
tail -f logs/app-$(date +%Y-%m-%d).log | pino-pretty
```

### Searching Logs

```bash
# Find all failed login attempts today
cat logs/security-$(date +%Y-%m-%d).log | jq 'select(.event=="login_failed")'

# Count failed logins by username
cat logs/security-*.log | jq -r 'select(.event=="login_failed") | .username' | sort | uniq -c

# Find all rate limit violations
cat logs/security-*.log | jq 'select(.event=="rate_limit_exceeded")'

# Find errors from specific IP
cat logs/app-*.log | jq 'select(.ip=="192.168.1.1" and .level=="error")'

# Search across all days
grep "login_failed" logs/security-*.log
```

### Time Range Queries

```bash
# This week's logs
cat logs/app-2025-11-{16..22}.log | jq '.'

# Yesterday's errors
cat logs/error-$(date -d yesterday +%Y-%m-%d).log | jq '.'

# Specific user activity
cat logs/security-*.log | jq 'select(.username=="john")'
```

### Development Mode

In development, logs are also printed to console with pretty formatting:

```bash
npm run start:dev

# Output:
[14:32:01.234] INFO: login_success
    userId: 1
    username: "john"
    ip: "192.168.1.1"
```

### Archiving Logs

```bash
# Archive and compress last month
tar -czf archive/logs-2025-10.tar.gz logs/*-2025-10-*.log.gz
rm logs/*-2025-10-*.log.gz

# Or use a cron job
0 0 1 * * tar -czf ~/archive/logs-$(date -d "last month" +\%Y-\%m).tar.gz ~/nace-api/logs/*-$(date -d "last month" +\%Y-\%m)-*.log.gz && rm ~/nace-api/logs/*-$(date -d "last month" +\%Y-\%m)-*.log.gz
```

### Disk Space Monitoring

```bash
# Check logs directory size
du -sh logs/

# List files by size
du -h logs/* | sort -h

# Count total log files
ls -1 logs/ | wc -l
```
