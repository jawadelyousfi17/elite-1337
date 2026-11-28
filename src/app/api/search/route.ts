import { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { campusName, loadRankingDataset } from '@/lib/dataset';
import { loadPendingCorrections } from '@/lib/corrections';
import { loadRecentMarks } from '@/lib/recent-validated';
import { loadLockedTeams } from '@/lib/locked-teams';
import { photoReferences } from '@/lib/avatars/intra-photo';
import { searchProjects, searchStudents, type ProjectHit } from '@/lib/student-search';
import { withTimeout } from '@/lib/timeout';
import { isAccessAdmin } from '@/lib/user-controls';

export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'private, no-store' };

/** Command center search (admins only): students from the cached rankings and projects from the viewer's campus correction caches. Never waits long on a cold cache. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ students: [], projects: [] }, { status: 401, headers: noStore });
  // Admin-only for now, like the navbar button.
  if (!await isAccessAdmin(session.user.login)) return Response.json({ students: [], projects: [] }, { status: 404, headers: noStore });
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 40);
  if (q.length < 2) return Response.json({ students: [], projects: [] }, { headers: noStore });
  const state = await loadRankingDataset();
  if (state.status !== 'ready') return Response.json({ students: [], projects: [] }, { status: 503, headers: noStore });
  const hits = searchStudents(state.data, q);
  const photos = photoReferences(hits);
  const campus = state.data.students.find((student) => String(student.id) === session.user.id)?.campusIds[0];
  let projects: ProjectHit[] = [];
  if (campus) {
    const [pending, marks] = await Promise.all([withTimeout(loadPendingCorrections(campus), 1500, null), withTimeout(loadRecentMarks(campus), 1500, null)]);
    const rows = [
      ...(pending?.status === 'ready' ? pending.rows.map((row) => ({ ...row, waiting: true })) : []),
      ...(marks?.status === 'ready' ? [...marks.validated, ...marks.failed].map((row) => ({ ...row, waiting: false })) : []),
    ];
    projects = searchProjects(rows, q);
  }
  // Waiting and locked projects of the students shown, only when their campus lists answer fast (a cold list keeps loading for next time).
  const campuses = [...new Set(hits.map((hit) => hit.campusId).filter((id): id is number => !!id))];
  const lists = await Promise.all(campuses.map((id) => Promise.all([withTimeout(loadPendingCorrections(id), 800, null), withTimeout(loadLockedTeams(id), 800, null)])));
  const waiting = new Map<number, number>(), locked = new Map<number, number>();
  for (const [pending, teams] of lists) {
    if (pending?.status === 'ready') for (const row of pending.rows) waiting.set(row.userId, (waiting.get(row.userId) ?? 0) + 1);
    if (teams?.status === 'ready') for (const row of teams.rows) locked.set(row.userId, (locked.get(row.userId) ?? 0) + 1);
  }
  return Response.json({ students: hits.map((hit) => ({ ...hit, photo: photos[hit.id] ?? null, campus: hit.campusId ? campusName(state.data, hit.campusId) : null, waiting: waiting.get(hit.id) ?? 0, locked: locked.get(hit.id) ?? 0 })), projects }, { headers: noStore });
}
