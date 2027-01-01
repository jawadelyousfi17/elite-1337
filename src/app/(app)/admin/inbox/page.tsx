import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { Avatar } from '@/components/avatar';
import { Mail, Check, Users } from '@/components/icons';
import { isDemo } from '@/lib/demo';
import { requireStudent } from '@/lib/guard';
import { inboxPage } from '@/lib/inbox';
import { withTimeout } from '@/lib/timeout';
import { isAccessAdmin } from '@/lib/user-controls';
import { AdminTabs } from '../admin-tabs';
import { adminDirectory } from '../directory';
import { PreviewBar, sampleStudents, type PreviewParams } from '../preview';
import { Composer } from './composer';

export const metadata = { title: 'Inbox', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Restricts delivery and outgoing history to the current administrator. */
export default async function InboxPage({ searchParams }: { searchParams: Promise<PreviewParams & { before?: string }> }) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const query = await searchParams;
  const preview = query.preview === '1';
  const before = z.string().regex(/^[1-9]\d{0,18}$/).safeParse(query.before);
  const [directory, sent] = await Promise.all([
    adminDirectory(preview), preview ? null : withTimeout(inboxPage(user.id, 'sent', before.data), 3000, null),
  ]);
  const messages = preview ? sampleStudents().slice(0, 2).map(({ login }, index) => ({
    recipient: index ? login : '*', id: String(index), read: index === 1, sent: new Date(Date.now() - (index + 1) * 3600000).toISOString(),
    body: index ? 'Thanks for reporting the campus filter issue. The fix is live.' : 'Your new community badge is ready. Check your profile to see it.',
  })) : sent?.messages;
  return <div className="shell ad-layout">
    <AdminTabs current="/admin/inbox" preview={preview}/>
    <main className="of fa ib-admin">
      <PreviewBar sample={preview || isDemo()} path="/admin/inbox"/>
      {isDemo() && !preview && <p className="ad-hint">Send to @{user.login} to try the floating inbox. Demo messages reset when the server restarts.</p>}
      {preview && <p className="ad-hint">Preview only. Sending is disabled.</p>}
      {!preview && !sent && <p className="ad-hint" role="status">Messaging is unavailable. Check the database connection.</p>}
      <Composer directory={directory} disabled={preview || !sent}/>
      <section className="ib-history" aria-label="Sent messages">
        <header><span className="ad-tile" data-tone="indigo"><Mail size={17}/></span>Sent messages</header>
        {!messages?.length ? <p className="fa-empty">{sent ? 'No messages sent yet.' : 'History is unavailable.'}</p> :
          messages.map(message => <article key={message.id}>
            {message.recipient === '*' ? <span className="ad-tile" data-tone="violet"><Users size={18}/></span>
              : <Avatar login={message.recipient} src={directory.get(message.recipient)} size={36}/>}
            <div><strong>{message.recipient === '*' ? 'All users' : '@' + message.recipient}</strong><p>{message.body}</p>
              <time dateTime={message.sent}>{new Date(message.sent).toLocaleString('en-GB', { timeZone: 'Africa/Casablanca', dateStyle: 'medium', timeStyle: 'short' })}</time>
            </div>
            <small>{message.recipient === '*' ? 'Broadcast' : <>{message.read && <Check size={13}/>}{message.read ? 'Read' : 'Sent'}</>}</small>
          </article>)}
        {sent?.more && <Link href={'/admin/inbox?before=' + sent.messages.at(-1)?.id}>Older messages</Link>}
        {before.success && <Link href="/admin/inbox">Newest messages</Link>}
      </section>
    </main>
  </div>;
}
