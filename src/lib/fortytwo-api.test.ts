import { describe, expect, it } from 'vitest';
import { FortyTwoClient, IncompletePopulationError, RateBudgetError, RequestPacer } from './fortytwo-api';

const row = (id: number) => ({ id, cursus_id: 21, level: 10, end_at: null, user: { id, login: `student${id}`, 'active?': true } });
function clientFor(total: number, missingPage = false) {
  process.env.FORTYTWO_CLIENT_ID = 'fixture-id'; process.env.FORTYTWO_CLIENT_SECRET = 'fixture-secret';
  const requested: number[] = [];
  const fetcher = (async (input: RequestInfo | URL) => {
    const url = new URL(input.toString());
    if (url.pathname === '/oauth/token') return new Response(JSON.stringify({ access_token: 'fixture-token', expires_in: 3600 }), { status: 200 });
    const page = Number(url.searchParams.get('page[number]'));
    requested.push(page);
    const start = (page - 1) * 100 + 1;
    const size = missingPage && page === 2 ? 80 : Math.max(0, Math.min(100, total - start + 1));
    return new Response(JSON.stringify(Array.from({ length: size }, (_, i) => row(start + i))), { status: 200, headers: { 'x-total': String(total) } });
  }) as typeof fetch;
  return { api: new FortyTwoClient(new RequestPacer(0, 1180), fetcher), requested };
}
describe('42 API pagination and limits', () => {
  it('verifies complete Piscine pages before showing candidates', async () => {
    process.env.FORTYTWO_CLIENT_ID = 'fixture-id'; process.env.FORTYTWO_CLIENT_SECRET = 'fixture-secret';
    const fetcher = (async (input: RequestInfo | URL) => {
      const url = new URL(input.toString());
      if (url.pathname === '/oauth/token') return new Response(JSON.stringify({ access_token: 'fixture-token', expires_in: 3600 }));
      const page = Number(url.searchParams.get('page[number]'));
      const start = (page - 1) * 100 + 1;
      const count = page === 1 ? 100 : 2;
      return new Response(JSON.stringify(Array.from({ length: count }, (_, i) => ({ id: start + i, login: `user${start + i}`, pool_year: '2024', pool_month: 'july' }))), { headers: { 'x-total': '102' } });
    }) as typeof fetch;
    const api = new FortyTwoClient(new RequestPacer(0, 1180), fetcher);
    expect(await api.usersByPiscine(16, '2024', 'july')).toHaveLength(102);
  });
  it('batches Piscine progress instead of fetching one candidate at a time', async () => {
    process.env.FORTYTWO_CLIENT_ID = 'fixture-id'; process.env.FORTYTWO_CLIENT_SECRET = 'fixture-secret';
    const batches: number[][] = [];
    const fetcher = (async (input: RequestInfo | URL) => {
      const url = new URL(input.toString());
      if (url.pathname === '/oauth/token') return new Response(JSON.stringify({ access_token: 'fixture-token', expires_in: 3600 }));
      const ids = (url.searchParams.get('filter[user_id]') ?? '').split(',').filter(Boolean).map(Number);
      batches.push(ids);
      return new Response(JSON.stringify(ids.map((id) => ({ ...row(id), id: id * 10, cursus_id: 9 }))), { headers: { 'x-total': String(ids.length) } });
    }) as typeof fetch;
    const api = new FortyTwoClient(new RequestPacer(0, 1180), fetcher);
    const records = await api.cursusUsersFor(Array.from({ length: 205 }, (_, index) => index + 1), 9);
    expect(records).toHaveLength(205);
    expect(batches.map((batch) => batch.length)).toEqual([100, 100, 5]);
  });
  it('fetches all pages and verifies the reported total', async () => {
    const { api, requested } = clientFor(201);
    const records = await api.cursusUsers(16, 21);
    expect(records).toHaveLength(201);
    expect(requested.sort()).toEqual([1, 2, 3]);
  });
  it('rejects a partial population instead of publishing misleading ranks', async () => {
    const { api } = clientFor(201, true);
    await expect(api.cursusUsers(16, 21)).rejects.toBeInstanceOf(IncompletePopulationError);
  });
  it('enforces an hourly request budget', async () => {
    const pace = new RequestPacer(0, 2);
    await pace.acquire(); await pace.acquire();
    await expect(pace.acquire()).rejects.toBeInstanceOf(RateBudgetError);
  });
  it('retries HTTP 429 and succeeds without using partial data', async () => {
    process.env.FORTYTWO_CLIENT_ID = 'fixture-id'; process.env.FORTYTWO_CLIENT_SECRET = 'fixture-secret';
    let attempts = 0;
    const fetcher = (async (input: RequestInfo | URL) => {
      if (input.toString().includes('/oauth/token')) return new Response(JSON.stringify({ access_token: 'fixture-token', expires_in: 3600 }));
      attempts++;
      if (attempts === 1) return new Response('', { status: 429 });
      return new Response(JSON.stringify([row(1)]), { headers: { 'x-total': '1' } });
    }) as typeof fetch;
    const api = new FortyTwoClient(new RequestPacer(0, 1180), fetcher);
    expect(await api.cursusUsers(16, 21)).toHaveLength(1);
    expect(attempts).toBe(2);
  });
});

describe('attribute snapshot pagination', () => {
  it('reuses the paced client and walks complete pages', async () => {
    const { api, requested } = clientFor(201);
    const { z } = await import('zod');
    expect(await api.completeList('quests/common-core/quests_users', z.object({ id: z.number() }), {}, 4)).toHaveLength(201);
    expect(requested).toEqual([1, 2, 3]);
  });
  it('stops at the budget and rejects truncated snapshots', async () => {
    const { z } = await import('zod');
    const { api, requested } = clientFor(201);
    await expect(api.completeList('coalitions_users', z.object({ id: z.number() }), {}, 2)).rejects.toBeInstanceOf(IncompletePopulationError);
    expect(requested).toEqual([1]);
    await expect(clientFor(201, true).api.completeList('coalitions_users', z.object({ id: z.number() }), {}, 4)).rejects.toBeInstanceOf(IncompletePopulationError);
  });
  it('rejects missing totals, changing totals and duplicate records in cached pages', async () => {
    const { z } = await import('zod');
    const { api } = clientFor(1);
    const schema = z.object({ id: z.number() });
    await expect(api.completeList('fixture', schema, {}, 4, async () => ({ data: [{ id: 1 }], total: null }))).rejects.toBeInstanceOf(IncompletePopulationError);
    await expect(api.completeList('fixture', schema, {}, 4, async () => ({ data: [{ id: 1 }, { id: 1 }], total: 2 }))).rejects.toBeInstanceOf(IncompletePopulationError);
    await expect(api.completeList('fixture', schema, {}, 4, async (page) => ({ data: Array.from({ length: 100 }, (_, id) => ({ id })), total: page === 1 ? 101 : 102 }))).rejects.toBeInstanceOf(IncompletePopulationError);
  });
});
