export function calculateBillingPeriodEnd(
  subscriptionCreatedAt: Date,
  now: Date = new Date(),
): Date {
  const subscriptionDay = subscriptionCreatedAt.getDate();

  let result = new Date(now.getFullYear(), now.getMonth(), subscriptionDay);

  if (result.getDate() !== subscriptionDay) {
    result = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  }

  if (result <= now) {
    result = new Date(now.getFullYear(), now.getMonth() + 1, subscriptionDay);
    if (result.getDate() !== subscriptionDay) {
      result = new Date(now.getFullYear(), now.getMonth() + 2, 0);
    }
  }

  return result;
}
