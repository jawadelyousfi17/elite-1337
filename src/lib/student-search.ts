import type { RankingDataset } from './dataset';
import { matchesSearch } from './search';
import { cohortRank } from './ranking';

export type StudentHit = { id: number; login: string; name: string | null; level: number; blackholed: boolean; photo: string | null | undefined; campusId: number | null; cohort: string | null; cohortRank: number | null; frozen: boolean };
export type ProjectHit = { slug: string; name: string; waiting: number };

/** Students matching a login or name: exact and prefix logins first, then active before blackholed, then by level. Anonymous students never match. */
export function searchStudents(dataset: RankingDataset, q: string, { exclude, limit = 8 }: { exclude?: number; limit?: number } = {}): StudentHit[] {
  const lower = q.toLowerCase();
  const score = (login: string) => login.toLowerCase() === lower ? 0 : login.toLowerCase().startsWith(lower) ? 1 : 2;
  const active = dataset.students.filter((student) => !student.anonymous && student.id !== exclude && matchesSearch(q, [student.login, student.displayName]))
    .map((student) => ({ id: student.id, login: student.login, name: student.displayName, level: student.level, blackholed: false, photo: student.photo, campusId: student.campusIds[0] ?? null, cohort: student.commonCoreCohort, frozen: !!student.frozen, student }));
  const lost = dataset.blackholed.filter((student) => !student.anonymous && matchesSearch(q, [student.login, student.displayName]))
    .map((student) => ({ id: student.id, login: student.login, name: student.displayName, level: student.level, blackholed: true, photo: student.photo, campusId: student.campusIds[0] ?? null, cohort: student.commonCoreCohort, frozen: false, student: null }));
  // Cohort ranks only for the few students returned: ranking a cohort walks the whole population.
  return [...active, ...lost].sort((a, b) => score(a.login) - score(b.login) || Number(a.blackholed) - Number(b.blackholed) || b.level - a.level).slice(0, limit)
    .map(({ student, ...hit }) => ({ ...hit, cohortRank: student ? cohortRank(dataset.students, student, hit.campusId ?? undefined) : null }));
}

/** Projects seen in a campus's correction data, with how many are waiting now; most waiting first. */
export function searchProjects(rows: { project: string; projectSlug: string; waiting: boolean }[], q: string, limit = 5): ProjectHit[] {
  const found = new Map<string, ProjectHit>();
  for (const row of rows) {
    if (!matchesSearch(q, [row.project, row.projectSlug])) continue;
    const hit = found.get(row.projectSlug) ?? { slug: row.projectSlug, name: row.project, waiting: 0 };
    if (row.waiting) hit.waiting++;
    found.set(row.projectSlug, hit);
  }
  return [...found.values()].sort((a, b) => b.waiting - a.waiting || a.name.localeCompare(b.name)).slice(0, limit);
}
