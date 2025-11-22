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

## Event Categories

All events follow a structured JSON format with standard fields:
- `level` - Log level (info, warn, error)
- `time` - ISO 8601 timestamp
- `event` - Event type identifier
- Additional context fields (userId, ip, etc.)

### Security Events (security-YYYY-MM-DD.log)

Authentication and security-related events with `context: "security"`:
- Login attempts (success/failure)
- Token operations (refresh, validation)
- Logout events
- Rate limiting violations

**Example structure:**
```json
{
  "level": "info",
  "time": "2025-11-22T14:32:01.234Z",
  "context": "security",
  "event": "login_success",
  "userId": 1,
  "username": "john",
  "ip": "192.168.1.1"
}
```

### Application Events (app-YYYY-MM-DD.log)

Application lifecycle and operational events:
- Startup/shutdown
- Configuration errors
- System-level issues

**Example structure:**
```json
{
  "level": "info",
  "time": "2025-11-22T10:00:00.000Z",
  "event": "app_starting",
  "port": 3000,
  "env": "development",
  "nodeVersion": "v20.10.0"
}
```

### HTTP Errors (app-YYYY-MM-DD.log & error-YYYY-MM-DD.log)

HTTP request errors (4xx client errors, 5xx server errors):
- Client errors (400-499)
- Server errors (500-599)
- Includes request context (method, URL, IP)

**Example structure:**
```json
{
  "level": "error",
  "time": "2025-11-22T14:30:00.456Z",
  "event": "http_error",
  "status": 500,
  "message": "Internal server error",
  "method": "GET",
  "url": "/api/data",
  "ip": "192.168.1.1"
}
```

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

**Note:** The source code is the authoritative reference for event types and their schemas. See `src/auth/`, `src/main.ts`, and `src/common/filters/` for logging implementations.

## Accessing Logs

### View Logs in Terminal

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

### Search Logs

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

### Query Specific Time Ranges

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

## Log Management

### Retention

Logs are automatically deleted after 30 days by `rotating-file-stream`. No manual cleanup required.

### Archive Old Logs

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

## Configuration

### Environment Variables

```env
# Log level (debug, info, warn, error)
LOG_LEVEL=info              # Default: info

# Node environment affects console output
NODE_ENV=production         # production | development
```

**Development**: Logs to console (pretty) + files
**Production**: Logs to files only (JSON)

## Security Considerations

### What NOT to Log

- Passwords (plain or hashed)
- JWT tokens (full token values)
- Session IDs
- Credit card numbers
- API keys / secrets

### What to Log

- Usernames (for audit trail)
- IP addresses
- Event types
- Timestamps
- Error messages (sanitized)
- Request paths

### Log Access

- Logs contain sensitive audit information
- Restrict file system access: `chmod 600 logs/*.log`
- Only authorized personnel should access logs
- Consider encrypting archived logs

## Monitoring & Alerts

For production, consider setting up alerts for:

- Multiple failed login attempts from same IP (potential brute force)
- Rate limit violations spike (potential DoS)
- High error rates (application issues)
- Security config errors (critical)

**Example alert queries:**

```bash
# Alert if >10 failed logins from same IP in 1 minute
cat logs/security-$(date +%Y-%m-%d).log | \
  jq -r 'select(.event=="login_failed") | .ip' | \
  sort | uniq -c | awk '$1 > 10'

# Alert if any security config errors
cat logs/app-$(date +%Y-%m-%d).log | \
  jq -e 'select(.event=="security_config_error")' && echo "ALERT: Security misconfiguration"
```

## Future Enhancements

- HTTP request logging middleware (track all API calls)
- Performance metrics (response time tracking)
- Log forwarding to external services (optional)
- Log aggregation for multi-instance deployments
- Automated anomaly detection
- Dashboard for log visualization

## References

- [Pino Documentation](https://getpino.io/)
- [rotating-file-stream](https://github.com/iccicci/rotating-file-stream)
- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
