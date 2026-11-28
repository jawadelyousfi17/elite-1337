import { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { loadRankingDataset } from '@/lib/dataset';
import { searchStudents } from '@/lib/student-search';
import { photoReferences } from '@/lib/avatars/intra-photo';

export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'private, no-store' };

/** Up to 8 students (active first, then blackholed) matching a login or name, for the race picker. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ results: [] }, { status: 401, headers: noStore });
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 40);
  if (q.length < 2) return Response.json({ results: [] }, { headers: noStore });
  const state = await loadRankingDataset();
  if (state.status !== 'ready') return Response.json({ results: [] }, { status: 503, headers: noStore });
  const top = searchStudents(state.data, q, { exclude: Number(session.user.id) });
  const photos = photoReferences(top);
  return Response.json({ results: top.map(({ photo: _photo, ...student }) => ({ ...student, photo: photos[student.id] ?? null })) }, { headers: noStore });
}
