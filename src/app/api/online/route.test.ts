import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { recordOnline } from '@/lib/online-users';
import { POST } from './route';

vi.mock('@/auth', () => ({ auth: vi.fn() }));
vi.mock('@/lib/online-users', () => ({ recordOnline: vi.fn() }));
vi.mock('next/server', async (original) => ({ ...(await original<typeof import('next/server')>()), after: (work: () => void) => work() }));

const user = { id: '900000001', login: 'test-student' };
const request = (headers: Record<string, string>, path = '/stats') => new NextRequest('http://app:3000/api/online', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ path, id: '900000099' }),
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('AUTH_URL', '');
  vi.stubEnv('NEXTAUTH_URL', '');
  vi.stubEnv('SITE_URL', '');
  vi.mocked(auth).mockResolvedValue({ user } as never);
});
afterEach(() => vi.unstubAllEnvs());

describe('online heartbeat behind a reverse proxy', () => {
  it('accepts browser same-origin metadata when the internal URL differs', async () => {
    const response = await POST(request({ origin: 'https://elite.example', 'sec-fetch-site': 'same-origin' }));
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(recordOnline).toHaveBeenCalledWith(user, '/stats');
  });
  it('uses the configured public URL for clients without fetch metadata', async () => {
    vi.stubEnv('AUTH_URL', 'https://elite.example');
    expect((await POST(request({ origin: 'https://elite.example' }))).status).toBe(204);
  });
  it('rejects cross-site and same-site requests even with an allowed origin', async () => {
    vi.stubEnv('AUTH_URL', 'https://elite.example');
    for (const site of ['cross-site', 'same-site']) {
      expect((await POST(request({ origin: 'https://elite.example', 'sec-fetch-site': site }))).status).toBe(403);
    }
    expect((await POST(request({ origin: 'https://evil.example' }))).status).toBe(403);
    expect((await POST(request({}))).status).toBe(403);
    expect(recordOnline).not.toHaveBeenCalled();
  });
  it('requires authentication before recording anything', async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);
    expect((await POST(request({ 'sec-fetch-site': 'same-origin' }))).status).toBe(401);
    expect(recordOnline).not.toHaveBeenCalled();
  });
  it('keeps admin pages generic and rejects invalid page paths', async () => {
    expect((await POST(request({ 'sec-fetch-site': 'same-origin' }, '/admin/online'))).status).toBe(204);
    expect(recordOnline).toHaveBeenCalledWith(user, '/admin');
    expect((await POST(request({ 'sec-fetch-site': 'same-origin' }, '/unknown'))).status).toBe(400);
  });
});
