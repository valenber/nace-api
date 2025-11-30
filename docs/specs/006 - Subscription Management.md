# Subscription Management Specification

## Overview

Vendor-agnostic subscription system enabling swapping payment providers (Polar, Stripe, Paddle) without changing business logic. Application database is the source of truth for user accounts and subscription state.

**Design Principle**: Payment providers handle payment processing only. Application owns customer relationships and subscription data.

### Provider Abstraction

Payment provider logic isolated behind abstraction layer. Providers are swappable without affecting application business logic.

**Application Layer** (subscription business logic):

- Subscription tier enforcement
- Usage tracking and limits
- User subscription state management

**Provider Layer** (payment processing):

- Checkout flow
- Subscription lifecycle (create, update, cancel)
- Webhook event handling
- Payment retry logic

**Current Provider**: Polar.sh
**Future Providers**: Stripe, Paddle (can be added without changing app logic)

### Data Ownership

**Application Database** (source of truth):

- User accounts
- Subscription tier and status
- Provider identifiers (for sync only)
- Subscription history

**Provider System** (payment processing):

- Payment methods
- Billing automation
- Invoice generation
- Dunning management

## User Flows

### Subscribing to Paid Tier

1. User logs into dashboard
2. Selects subscription tier (Pro or Enterprise)
3. Redirected to payment provider checkout
4. Completes payment on provider's system
5. Provider notifies application via webhook
6. Application updates user's tier and status
7. User gains access to tier features immediately

### Canceling Subscription

1. User initiates cancellation from dashboard
2. Application requests cancellation from provider
3. Provider confirms and sets end date (end of billing period)
4. User retains access until subscription period ends
5. Application automatically downgrades to free tier after expiration

### Payment Failure

1. Provider attempts payment renewal
2. Payment fails (expired card, insufficient funds)
3. Provider enters grace period (7 days)
4. Application notifies user via email (see [005 - Email System](./005%20-%20Email%20System.md))
5. If payment succeeds within grace period: subscription continues
6. If grace period expires: subscription canceled, downgrade to free tier

## Webhook Integration

Provider sends webhook events for subscription lifecycle changes:

- Subscription created/activated
- Subscription updated (tier change, payment method)
- Subscription canceled
- Payment succeeded/failed

**Requirements**:

- Webhook signature verification (prevent spoofed events)
- Idempotent processing (handle duplicate events)
- Asynchronous processing (return 200 immediately, process in background)
- Audit logging (see [003 - Logging](./003%20-%20Logging.md))

## Subscription State

Track subscription status in application database:

- **active**: Subscription paid and valid
- **trialing**: In trial period (if enabled)
- **past_due**: Payment failed, in grace period
- **canceled**: Subscription canceled, may have remaining access until period end
- **expired**: Subscription fully terminated

## API Access Enforcement

Subscription tier determines API access:

- Validate subscription status before processing API requests
- Enforce monthly usage limits based on tier
- Return appropriate errors (403 for expired, 429 for limit exceeded)
- See [002 - Rate Limiting](./002%20-%20Rate%20Limiting.md)

## Security Considerations

### Data Privacy

- Store minimal payment information (provider handles PCI compliance)
- Provider customer/subscription IDs only (no payment methods, card numbers)
- Hash email addresses in logs (see [003 - Logging](./003%20-%20Logging.md))
