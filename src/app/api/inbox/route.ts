import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import { inboxCount, inboxPage } from '@/lib/inbox';
import { userControl } from '@/lib/user-controls';
import { withTimeout } from '@/lib/timeout';

const params = z.object({ before: z.string().regex(/^[1-9]\d{0,18}$/).optional(), list: z.literal('1').optional() });
const headers = { 'Cache-Control': 'private, no-store' };

/** Only the current session can fetch its messages or badge count. */
export async function GET(request: NextRequest) {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return new NextResponse(null, { status: 401, headers });
  const control = await userControl(user.login);
  if (control && (!control.allowed || control.anonymized)) return new NextResponse(null, { status: 403, headers });
  const query = params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return new NextResponse(null, { status: 400, headers });
  const [unread, page] = await withTimeout(Promise.all([
    inboxCount(user.id), query.data.list ? inboxPage(user.id, 'inbox', query.data.before) : null,
  ]), 3500, [null, null] as const);
  if (unread === null || (query.data.list && !page)) return new NextResponse(null, { status: 503, headers });
  return NextResponse.json({ unread, ...page }, { headers });
}
