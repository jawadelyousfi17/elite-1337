import { after, NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { recordOnline } from '@/lib/online-users';
import { normalizePath } from '@/lib/site-stats-core';

const body = z.object({ path: z.string().max(200) });

/** Authenticated presence never accepts a student identity from the browser. */
export async function POST(request: NextRequest) {
  const session = await auth();
  const headers = { 'Cache-Control': 'private, no-store' };
  if (!session?.user?.id) return new NextResponse(null, { status: 401, headers });
  if (request.headers.get('origin') !== request.nextUrl.origin) return new NextResponse(null, { status: 403, headers });
  const parsed = body.safeParse(await request.json().catch(() => null));
  const raw = parsed.success ? parsed.data.path : '';
  const path = /^\/admin(?:\/|$)/.test(raw) ? '/admin' : normalizePath(raw);
  if (!path) return new NextResponse(null, { status: 400, headers });
  after(() => recordOnline(session.user, path));
  return new NextResponse(null, { status: 204, headers });
}
