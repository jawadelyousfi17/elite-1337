import { withStudentIntelligence } from '@/lib/student-intelligence';
import { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { loadRankingDataset } from '@/lib/dataset';
import { getStudentProfile } from '@/lib/student-overview';
import { frozenSeen, leaderboardRows, listPage, resolveFilters } from '@/lib/leaderboard-view';

export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'private, no-store' };

/** One more page of leaderboard rows for infinite scroll; same filters as the page, read from the cached rankings. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ rows: [] }, { status: 401, headers: noStore });
  const [state, profile] = await Promise.all([loadRankingDataset(), getStudentProfile(session.user.id).catch(() => null)]);
  if (state.status !== 'ready') return Response.json({ rows: [] }, { status: 503, headers: noStore });
  const dataset = await withStudentIntelligence(state.data, false);
  const raw = Object.fromEntries(request.nextUrl.searchParams);
  const { filters, own } = resolveFilters(raw, dataset, profile, session.user.id);
  const view = listPage(dataset, filters, own?.id, await frozenSeen(dataset, filters));
  // Asking past the end returns nothing, instead of repeating the last page.
  if (filters.page > view.pages) return Response.json({ rows: [], page: filters.page, pages: view.pages }, { headers: noStore });
  const rows = await leaderboardRows(dataset, view, session.user.id);
  return Response.json({ rows, page: view.page, pages: view.pages }, { headers: noStore });
}
