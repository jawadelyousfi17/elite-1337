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
  // Browsers determine this against the public URL, even when TLS ends at a reverse proxy.
  const site = request.headers.get('sec-fetch-site');
  const origin = request.headers.get('origin');
  const publicUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL || process.env.SITE_URL;
  let expectedOrigin = request.nextUrl.origin;
  try { if (publicUrl) expectedOrigin = new URL(publicUrl).origin; } catch { /* Fall back to the request URL. */ }
  if (site ? site !== 'same-origin' : !origin || origin !== expectedOrigin) return new NextResponse(null, { status: 403, headers });
  const parsed = body.safeParse(await request.json().catch(() => null));
  const raw = parsed.success ? parsed.data.path : '';
  const path = /^\/admin(?:\/|$)/.test(raw) ? '/admin' : normalizePath(raw);
  if (!path) return new NextResponse(null, { status: 400, headers });
  after(() => recordOnline(session.user, path));
  return new NextResponse(null, { status: 204, headers });
}
