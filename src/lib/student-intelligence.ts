import { unstable_cache } from 'next/cache';
import { z } from 'zod';
import { singleFlight } from './single-flight';
import { fortyTwoApi, IncompletePopulationError } from './fortytwo-api';
import { cursusId } from './config';
import { loadCampusCoalitions } from './coalitions';
import { withTimeout } from './timeout';
import { isDemo } from './demo';
import type { RankingDataset } from './dataset';

const questSchema = z.object({ id: z.number().int(), validated_at: z.iso.datetime({ offset: true }).nullish(), end_at: z.string().nullish(), user: z.object({ id: z.number().int() }), quest: z.object({ slug: z.literal('common-core'), cursus_id: z.number().int() }) });
const memberSchema = z.object({ id: z.number().int(), coalition_id: z.number().int(), user_id: z.number().int() });

function checkedPage<T extends { id: number }>(result: { data: T[]; total: number | null }, page: number) {
  if (result.total === null || result.data.length !== Math.max(0, Math.min(100, result.total - (page - 1) * 100)) || new Set(result.data.map((record) => record.id)).size !== result.data.length) throw new IncompletePopulationError('Attribute page is incomplete');
  return result;
}

// Cache small pages separately: an interrupted cold download keeps its completed requests.
const questPage = singleFlight(unstable_cache(async (campus: number, page: number) => checkedPage(await fortyTwoApi.request('quests/common-core/quests_users', z.array(questSchema), { 'filter[campus_id]': String(campus), sort: 'id', 'page[size]': '100', 'page[number]': String(page) }), page), ['1337-common-core-quest-page-v1'], { revalidate: 6 * 3600 }));
const membershipPage = singleFlight(unstable_cache(async (ids: string, page: number) => checkedPage(await fortyTwoApi.request('coalitions_users', z.array(memberSchema), { 'filter[coalition_id]': ids, sort: 'id', 'page[size]': '100', 'page[number]': String(page) }), page), ['1337-coalition-membership-page-v1'], { revalidate: 86_400 }));

/** Quest enrollment is independent of grade; a closed, unvalidated quest cannot prove current progress. */
export const loadCampusCommonCore = singleFlight(async (campus: number) => {
  const records = await fortyTwoApi.completeList('quests/common-core/quests_users', questSchema, { 'filter[campus_id]': String(campus) }, 40, (page) => questPage(campus, page));
  return records.filter((record) => record.quest.cursus_id === cursusId()).map((record) => ({ id: record.user.id, state: record.validated_at ? 'completed' as const : record.end_at ? 'unknown' as const : 'in-progress' as const }));
}, 5000);

/** One compact campus membership snapshot replaces per-row requests; incomplete downloads are never cached. */
export const loadCampusMemberships = singleFlight(async (campus: number) => {
  const coalitions = await loadCampusCoalitions(campus);
  if (!coalitions.length) return [];
  const ids = coalitions.map((coalition) => coalition.id).sort((a, b) => a - b).join(',');
  const records = await fortyTwoApi.completeList('coalitions_users', memberSchema, { 'filter[coalition_id]': ids }, 40, (page) => membershipPage(ids, page));
  const allowed = new Set(coalitions.map((coalition) => coalition.id));
  if (records.some((record) => !allowed.has(record.coalition_id))) throw new IncompletePopulationError('Coalition memberships escaped their campus scope');
  return records.map((record) => ({ userId: record.user_id, coalitionId: record.coalition_id }));
}, 5000);

/** Side attributes stay optional; hidden coalition details must not spend the shared API budget. */
export async function withStudentIntelligence(dataset: RankingDataset, includeCoalitions = true): Promise<RankingDataset> {
  if (isDemo()) return dataset;
  const loaded = await Promise.all(dataset.campuses.map(async (campus) => {
    const [coalitions, memberships, progress] = await Promise.all([
      includeCoalitions ? withTimeout(loadCampusCoalitions(campus.id).catch(() => null), 3000, null) : Promise.resolve(null),
      includeCoalitions ? withTimeout(loadCampusMemberships(campus.id).catch(() => null), 3000, null) : Promise.resolve(null),
      withTimeout(loadCampusCommonCore(campus.id).catch(() => null), 3000, null),
    ]);
    return { campus: campus.id, coalitions, memberships, progress };
  }));
  const progress = new Map<number, 'completed' | 'in-progress' | 'unknown'>();
  const memberships = new Map<number, Set<number>>();
  for (const source of loaded) {
    for (const record of source.progress ?? []) {
      const previous = progress.get(record.id);
      progress.set(record.id, previous === 'completed' || record.state === 'completed' ? 'completed' : previous && previous !== record.state ? 'unknown' : record.state);
    }
    for (const member of source.memberships ?? []) {
      const ids = memberships.get(member.userId) ?? new Set<number>();
      ids.add(member.coalitionId); memberships.set(member.userId, ids);
    }
  }
  const enrich = <T extends { id: number; campusIds: number[]; anonymous?: boolean }>(student: T) => {
    if (student.anonymous) return student;
    const sources = loaded.filter((source) => student.campusIds.includes(source.campus));
    const known = sources.every((source) => source.coalitions !== null && source.memberships !== null);
    const coalitions = sources.flatMap((source) => (source.coalitions ?? []).filter((coalition) => memberships.get(student.id)?.has(coalition.id)));
    return { ...student, commonCore: progress.get(student.id) ?? 'unknown' as const, coalitions: [...new Map(coalitions.map((coalition) => [coalition.id, coalition])).values()], coalitionKnown: known };
  };
  return { ...dataset, students: dataset.students.map(enrich), blackholed: dataset.blackholed.map(enrich), coalitions: [...new Map(loaded.flatMap((source) => source.coalitions ?? []).map((coalition) => [coalition.id, coalition])).values()] };
}
