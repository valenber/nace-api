import { calculateBillingPeriodEnd } from './billing-period.util';

describe('calculateBillingPeriodEnd', () => {
  it('returns next month anniversary when current date is past subscription day', () => {
    const subscriptionCreatedAt = new Date('2024-01-15');
    const now = new Date('2024-02-20');

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2024, 2, 15)); // Mar 15
  });

  it('returns current month anniversary when current date is before subscription day', () => {
    const subscriptionCreatedAt = new Date('2024-01-20');
    const now = new Date('2024-02-10');

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2024, 1, 20)); // Feb 20
  });

  it('returns next month when current date equals subscription day', () => {
    const subscriptionCreatedAt = new Date('2024-01-15');
    const now = new Date('2024-02-15');

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2024, 2, 15)); // Mar 15
  });

  it('clamps to last day of month when subscription day does not exist', () => {
    const subscriptionCreatedAt = new Date('2024-01-31');
    const now = new Date('2024-02-15');

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2024, 1, 29)); // Feb 29 (2024 is leap year)
  });

  it('handles month overflow when subscription day is 31 and next month has 30 days', () => {
    const subscriptionCreatedAt = new Date('2024-03-31');
    const now = new Date('2024-04-15');

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2024, 3, 30)); // Apr 30
  });

  it('handles year boundary', () => {
    const subscriptionCreatedAt = new Date('2024-01-15');
    const now = new Date('2024-12-20');

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2025, 0, 15)); // Jan 15, 2025
  });

  it('clamps leap year subscription day (Feb 29) to Feb 28 in non-leap year', () => {
    const subscriptionCreatedAt = new Date('2024-02-29'); // leap year
    const now = new Date('2025-02-15'); // non-leap year

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2025, 1, 28)); // Feb 28, 2025
  });

  it('handles day 1 subscription (boundary case)', () => {
    const subscriptionCreatedAt = new Date('2024-01-01');
    const now = new Date('2024-03-15');

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2024, 3, 1)); // Apr 1
  });

  it('rolls to next month when now is same day as billing period end (midnight comparison)', () => {
    const subscriptionCreatedAt = new Date('2024-01-15');
    const now = new Date('2024-02-15T15:30:00'); // 3:30pm on billing day

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    // billing period end is Feb 15 at midnight, which is <= Feb 15 3:30pm
    expect(result).toEqual(new Date(2024, 2, 15)); // Mar 15
  });

  it('handles multi-year subscriptions (3+ years old)', () => {
    const subscriptionCreatedAt = new Date('2021-06-15');
    const now = new Date('2025-06-10');

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2025, 5, 15)); // Jun 15, 2025
  });

  it('handles day 28 subscription in February (always valid)', () => {
    const subscriptionCreatedAt = new Date('2024-01-28');
    const now = new Date('2025-02-15'); // non-leap year

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    expect(result).toEqual(new Date(2025, 1, 28)); // Feb 28, 2025
  });

  it('handles first billing period (subscription created same day as now)', () => {
    const subscriptionCreatedAt = new Date('2024-03-15T10:00:00');
    const now = new Date('2024-03-15T14:00:00'); // same day, later time

    const result = calculateBillingPeriodEnd(subscriptionCreatedAt, now);

    // same day comparison: Mar 15 midnight <= Mar 15 2pm, rolls to next month
    expect(result).toEqual(new Date(2024, 3, 15)); // Apr 15
  });
});
