import { JwtThrottlerGuard } from './jwt-throttler.guard';

describe('JwtThrottlerGuard', () => {
  let guard: JwtThrottlerGuard;

  beforeEach(() => {
    guard = new JwtThrottlerGuard({} as never, {} as never, {} as never);
  });

  describe('getTracker', () => {
    it('should return user:{id} when user exists', async () => {
      const req = { user: { id: 'user-123', email: 'test@example.com' } };

      const tracker = await guard['getTracker'](req);

      expect(tracker).toBe('user:user-123');
    });

    it('should return unknown-user when no user', async () => {
      const req = {};

      const tracker = await guard['getTracker'](req);

      expect(tracker).toBe('unknown-user');
    });
  });
});
