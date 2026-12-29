import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { RankingDataset } from './dataset';

const fixtures = vi.hoisted(() => ({ requests: [] as string[], cache: new Map<string, unknown>(), fail: '', incomplete: false, badQuest: false }));
vi.mock('next/cache', () => ({ unstable_cache: <A extends unknown[], T>(fn: (...args: A) => Promise<T>, keys: string[]) => async (...args: A) => {
  const key = JSON.stringify([keys, args]);
  if (fixtures.cache.has(key)) return fixtures.cache.get(key);
  const value = await fn(...args); fixtures.cache.set(key, value); return value;
} }));
vi.mock('./config', () => ({ cursusId: () => 21 }));
vi.mock('./demo', () => ({ isDemo: () => false }));
vi.mock('./fortytwo-api', async (original) => {
  const actual = await original<typeof import('./fortytwo-api')>();
  const api = new actual.FortyTwoClient();
  api.request = async <T>(path: string, schema: z.ZodType<T>, params: Record<string, string> = {}) => {
    fixtures.requests.push(path);
    if (fixtures.fail === path) throw new Error('42 unavailable');
    const data = path === 'blocs' ? [{ cursus_id: 21, coalitions: [{ id: 73, name: 'Bios', color: '#02cdd1', score: 10, image_url: 'https://cdn.intra.42.fr/coalition/image/73/logo.svg' }] }]
      : path === 'coalitions_users' ? [{ id: 1, user_id: 1, coalition_id: 73 }]
      : [
        { id: 1, user: { id: 1 }, quest: { slug: 'common-core', cursus_id: fixtures.badQuest ? 9 : 21 }, validated_at: '2026-01-01T00:00:00Z', end_at: null },
        { id: 2, user: { id: 2 }, quest: { slug: 'common-core', cursus_id: 21 }, validated_at: null, end_at: null },
        { id: 3, user: { id: 3 }, quest: { slug: 'common-core', cursus_id: 21 }, validated_at: null, end_at: '2026-01-01T00:00:00Z' },
      ];
    expect(params['page[size]'] ?? '100').toBe('100');
    return { data: schema.parse(data), total: data.length + (fixtures.incomplete && path === 'coalitions_users' ? 1 : 0) };
  };
  return { ...actual, fortyTwoApi: api };
});

const dataset = (): RankingDataset => ({ students: [1, 2, 3, 4].map((id) => ({ id, login: `s${id}`, displayName: null, level: 30 - id, poolYear: null, poolMonth: null, commonCoreCohort: '2026', campusIds: [16], globalRank: id, campusRanks: { 16: id }, academicStatus: id === 1 ? 'cadet' : 'transcender' })), blackholed: [], acceptedUserIds: [1, 2, 3, 4], campuses: [{ id: 16, name: 'Khouribga' }], complete: true, fetchedAt: '2026-01-01T00:00:00Z' });
beforeEach(() => { vi.resetModules(); fixtures.requests = []; fixtures.cache.clear(); fixtures.fail = ''; fixtures.incomplete = false; fixtures.badQuest = false; });

describe('shared student intelligence', () => {
  it('uses independent quest evidence, preserves ranks and distinguishes missing membership from unavailable data', async () => {
    const { withStudentIntelligence } = await import('./student-intelligence');
    const input = dataset();
    const data = await withStudentIntelligence(input);
    expect(data.students[0]).toMatchObject({ academicStatus: 'cadet', commonCore: 'completed', globalRank: 1, coalitions: [{ id: 73, name: 'Bios' }], coalitionKnown: true });
    expect(data.students[1]).toMatchObject({ academicStatus: 'transcender', commonCore: 'in-progress', coalitions: [], coalitionKnown: true });
    expect(data.students[2].commonCore).toBe('unknown');
    expect(data.students[3].commonCore).toBe('unknown');
    expect(input.students[0]).not.toHaveProperty('commonCore');
    expect(fixtures.requests.sort()).toEqual(['blocs', 'coalitions_users', 'quests/common-core/quests_users']);
    await withStudentIntelligence(input);
    expect(fixtures.requests).toHaveLength(3);
    expect(JSON.stringify([...fixtures.cache.values()]).length).toBeLessThan(2_000_000);
  });
  it('fails soft for both side sources with no database configured', async () => {
    delete process.env.DATABASE_URL;
    fixtures.fail = 'coalitions_users';
    const { withStudentIntelligence } = await import('./student-intelligence');
    const data = await withStudentIntelligence(dataset());
    expect(data.students).toHaveLength(4);
    expect(data.students[0]).toMatchObject({ coalitionKnown: false, coalitions: [], commonCore: 'completed' });
  });
  it('rejects partial membership pages rather than claiming unassigned students', async () => {
    fixtures.incomplete = true;
    const { withStudentIntelligence } = await import('./student-intelligence');
    expect((await withStudentIntelligence(dataset())).students[1].coalitionKnown).toBe(false);
  });
  it('does not invent completion from grade when quests fail or belong to another cursus', async () => {
    fixtures.badQuest = true;
    const { withStudentIntelligence } = await import('./student-intelligence');
    expect((await withStudentIntelligence(dataset())).students[0].commonCore).toBe('unknown');
  });
  it('keeps anonymous rows out of coalition and quest associations', async () => {
    const { withStudentIntelligence } = await import('./student-intelligence');
    const input = dataset(); input.students[0] = { ...input.students[0], id: -1, anonymous: true, academicStatus: 'unknown' };
    const row = (await withStudentIntelligence(input)).students[0];
    expect(row).not.toHaveProperty('coalitions');
    expect(row).not.toHaveProperty('commonCore');
  });
});

it('shares persistent page caches with a fresh server instance', async () => {
  const first = await import('./student-intelligence');
  await first.withStudentIntelligence(dataset());
  expect(fixtures.requests).toHaveLength(3);
  vi.resetModules();
  const second = await import('./student-intelligence');
  expect((await second.withStudentIntelligence(dataset())).students[0].commonCore).toBe('completed');
  expect(fixtures.requests).toHaveLength(3);
});

it('does not cache malformed partial pages, so the next instance can retry', async () => {
  fixtures.incomplete = true;
  await (await import('./student-intelligence')).withStudentIntelligence(dataset());
  fixtures.incomplete = false;
  vi.resetModules();
  expect((await (await import('./student-intelligence')).withStudentIntelligence(dataset())).students[0].coalitions).toHaveLength(1);
  expect(fixtures.requests.filter((path) => path === 'coalitions_users')).toHaveLength(2);
});

it('skips coalition API reads when the view only displays academic attributes', async () => {
  const { withStudentIntelligence } = await import('./student-intelligence');
  const data = await withStudentIntelligence(dataset(), false);
  expect(data.students[0]).toMatchObject({ commonCore: 'completed', academicStatus: 'cadet' });
  expect(fixtures.requests).toEqual(['quests/common-core/quests_users']);
});
