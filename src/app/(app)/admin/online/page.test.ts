import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { loadRankingDataset } from '@/lib/dataset';
import { onlineUsers } from '@/lib/online-users';
import OnlinePage from './page';

vi.mock('./refresh', () => ({ OnlineRefresh: () => null }));
vi.mock('@/lib/dataset', () => ({ loadRankingDataset: vi.fn() }));
vi.mock('@/lib/guard', () => ({ requireStudent: vi.fn() }));
vi.mock('@/lib/user-controls', () => ({ isAccessAdmin: vi.fn() }));
vi.mock('@/lib/online-users', () => ({ onlineUsers: vi.fn() }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('404'); }, useRouter: vi.fn() }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadRankingDataset).mockResolvedValue({ status: 'unavailable' });
  vi.stubGlobal('React', React);
  vi.mocked(requireStudent).mockResolvedValue({ id: '900000001', login: 'database-admin' });
  vi.mocked(onlineUsers).mockResolvedValue([]);
});
afterEach(() => vi.unstubAllGlobals());
it('accepts the shared admin policy, including database-granted administrators', async () => {
  vi.mocked(isAccessAdmin).mockResolvedValue(true);
  expect(await OnlinePage({ searchParams: Promise.resolve({}) })).toBeTruthy();
  expect(isAccessAdmin).toHaveBeenCalledWith('database-admin');
});
it('rejects non-admins before reading presence', async () => {
  vi.mocked(isAccessAdmin).mockResolvedValue(false);
  await expect(OnlinePage({ searchParams: Promise.resolve({}) })).rejects.toThrow('404');
  expect(onlineUsers).not.toHaveBeenCalled();
});

it('fills older sessions from the shared rankings, including blackholed students', async () => {
  vi.mocked(isAccessAdmin).mockResolvedValue(true);
  vi.mocked(onlineUsers).mockResolvedValue([{ id: '900000001', login: 'student', name: 'student', photo: null, path: '/stats', seenAt: '' }]);
  vi.mocked(loadRankingDataset).mockResolvedValue({ status: 'ready', data: { students: [], blackholed: [{ id: 900000001, displayName: 'Full Name', photo: '/users/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/test.jpg' }] } } as never);
  const html = (await import('react-dom/server')).renderToStaticMarkup(await OnlinePage({ searchParams: Promise.resolve({}) }));
  expect(html).toContain('Full Name');
});
it('renders existing details when rankings are unavailable and uses rankings for campus membership even with complete sessions', async () => {
  vi.mocked(isAccessAdmin).mockResolvedValue(true);
  const user = { id: '900000001', login: 'student', name: 'student', photo: null, path: '/stats', seenAt: '' };
  vi.mocked(onlineUsers).mockResolvedValue([user]);
  expect(await OnlinePage({ searchParams: Promise.resolve({}) })).toBeTruthy();
  expect(loadRankingDataset).toHaveBeenCalledTimes(1);
  vi.mocked(loadRankingDataset).mockClear();
  vi.mocked(onlineUsers).mockResolvedValue([{ ...user, name: 'Full Name', photo: 'photo' }]);
  expect(await OnlinePage({ searchParams: Promise.resolve({}) })).toBeTruthy();
  expect(loadRankingDataset).toHaveBeenCalledTimes(1);
});
it('does not keep the page waiting on a stalled ranking refresh', async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(isAccessAdmin).mockResolvedValue(true);
    vi.mocked(onlineUsers).mockResolvedValue([{ id: '900000001', login: 'student', name: null, photo: null, path: '/stats', seenAt: '' }]);
    vi.mocked(loadRankingDataset).mockReturnValue(new Promise(() => {}));
    const page = OnlinePage({ searchParams: Promise.resolve({}) });
    await vi.advanceTimersByTimeAsync(1500);
    expect(await page).toBeTruthy();
  } finally { vi.useRealTimers(); }
});

it('keeps sample sessions separate from live presence and ranking lookups', async () => {
  vi.mocked(isAccessAdmin).mockResolvedValue(true);
  const page = await OnlinePage({ searchParams: Promise.resolve({ preview: '1' }) });
  const html = (await import('react-dom/server')).renderToStaticMarkup(page);
  expect(html).toContain('Sample data');
  expect(html).not.toContain('profile.intra.42.fr');
  expect(onlineUsers).not.toHaveBeenCalled();
  expect(loadRankingDataset).not.toHaveBeenCalled();
});
