import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { RankingDataset } from '@/lib/dataset';

const fixtures = vi.hoisted(() => ({ signedIn: true, enrich: vi.fn(async (data: unknown) => data) }));
vi.mock('@/auth', () => ({ auth: async () => fixtures.signedIn ? { user: { id: '2', login: 's2' } } : null }));
vi.mock('@/lib/student-intelligence', () => ({ withStudentIntelligence: fixtures.enrich }));
vi.mock('@/lib/student-overview', () => ({ getStudentProfile: async () => null }));
vi.mock('@/lib/custom-badges', () => ({ customBadgesFor: async () => new Map() }));
vi.mock('@/lib/avatars/intra-photo', async (original) => ({ ...await original<typeof import('@/lib/avatars/intra-photo')>(), photoReferences: async () => ({}) }));
vi.mock('@/lib/dataset', async (original) => ({
  ...await original<typeof import('@/lib/dataset')>(),
  loadRankingDataset: async () => ({ status: 'ready', data: {
    students: Array.from({ length: 60 }, (_, index) => ({ id: index + 1, login: `s${index + 1}`, displayName: null, level: 60 - index, campusIds: [16], commonCoreCohort: '2026', poolYear: null, poolMonth: null, globalRank: index + 1, campusRanks: { 16: index + 1 }, academicStatus: index % 2 ? 'cadet' : 'transcender', commonCore: 'completed' })),
    blackholed: [], acceptedUserIds: [], campuses: [{ id: 16, name: 'Khouribga' }], fetchedAt: '2026-01-01T00:00:00Z', complete: true,
  } satisfies RankingDataset }),
}));
import { GET } from './route';
beforeEach(() => { fixtures.signedIn = true; fixtures.enrich.mockClear(); });

describe('leaderboard rows authentication and pagination', () => {
  it('rejects unauthenticated requests before accessing optional attributes', async () => {
    fixtures.signedIn = false;
    const response = await GET(new NextRequest('http://local/api/leaderboard/rows'));
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(fixtures.enrich).not.toHaveBeenCalled();
  });
  it('keeps combined academic filters on subsequent pages', async () => {
    const response = await GET(new NextRequest('http://local/api/leaderboard/rows?campus=16&cohort=2026&status=cadet&cc=completed&page=2'));
    const result = await response.json();
    expect(result).toMatchObject({ page: 2, pages: 2 });
    expect(result.rows).toHaveLength(5);
    expect(result.rows[0]).toMatchObject({ id: 52, rank: 26, academicStatus: 'cadet', commonCore: 'completed' });
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });
  it('does not repeat the final page for requests past the end', async () => {
    const response = await GET(new NextRequest('http://local/api/leaderboard/rows?status=cadet&cc=completed&page=3'));
    expect(await response.json()).toMatchObject({ rows: [], page: 3, pages: 2 });
  });
});
