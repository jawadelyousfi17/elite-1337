import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());
vi.mock('./db', () => ({ sql: () => query }));

beforeEach(() => { vi.resetModules(); query.mockReset(); });
afterEach(() => { vi.unstubAllEnvs(); });

describe('optional online presence', () => {
  it('does not touch the database when unconfigured', async () => {
    vi.stubEnv('DATABASE_URL', '');
    const { recordOnline, onlineUsers } = await import('./online-users');
    await recordOnline({ id: '900000001', login: 'test' }, '/stats');
    expect(await onlineUsers()).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it('fails soft and retries initialization after an outage', async () => {
    vi.stubEnv('DATABASE_URL', 'test');
    query.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
    const { recordOnline, onlineUsers } = await import('./online-users');
    await expect(recordOnline({ id: '900000001', login: 'test' }, '/stats')).resolves.toBeUndefined();
    expect(await onlineUsers()).toEqual([]);
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('uses a bounded active window and maps the latest student record', async () => {
    vi.stubEnv('DATABASE_URL', 'test');
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ user_id: '900000001', login: 'test', name: 'Test Student', photo: null, path: '/students/:id', seen_at: '2026-12-18T12:00:00Z' }]);
    const { onlineUsers } = await import('./online-users');
    expect(await onlineUsers()).toEqual([{ id: '900000001', login: 'test', name: 'Test Student', photo: null, path: '/students/:id', seenAt: '2026-12-18T12:00:00.000Z' }]);
    expect(query.mock.calls[1][0].join('')).toContain("interval '2 minutes'");
    expect(query.mock.calls[1][0].join('')).toContain('limit 300');
  });
});
