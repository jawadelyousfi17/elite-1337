import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { onlineUsers } from '@/lib/online-users';
import OnlinePage from './page';

vi.mock('@/lib/guard', () => ({ requireStudent: vi.fn() }));
vi.mock('@/lib/user-controls', () => ({ isAccessAdmin: vi.fn() }));
vi.mock('@/lib/online-users', () => ({ onlineUsers: vi.fn() }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('404'); }, useRouter: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('React', React);
  vi.mocked(requireStudent).mockResolvedValue({ id: '900000001', login: 'database-admin' });
  vi.mocked(onlineUsers).mockResolvedValue([]);
});
afterEach(() => vi.unstubAllGlobals());
it('accepts the shared admin policy, including database-granted administrators', async () => {
  vi.mocked(isAccessAdmin).mockResolvedValue(true);
  expect(await OnlinePage()).toBeTruthy();
  expect(isAccessAdmin).toHaveBeenCalledWith('database-admin');
});
it('rejects non-admins before reading presence', async () => {
  vi.mocked(isAccessAdmin).mockResolvedValue(false);
  await expect(OnlinePage()).rejects.toThrow('404');
  expect(onlineUsers).not.toHaveBeenCalled();
});
