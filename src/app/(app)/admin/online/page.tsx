import { notFound } from 'next/navigation';
import { Avatar } from '@/components/avatar';
import { ArrowUpRight } from '@/components/icons';
import { intraPhotoUrl } from '@/lib/avatars/intra-photo';
import { loadRankingDataset } from '@/lib/dataset';
import { fillOnlineProfiles } from '@/lib/online-user-profiles';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { onlineUsers } from '@/lib/online-users';
import { withTimeout } from '@/lib/timeout';
import { AdminTabs } from '../admin-tabs';
import { OnlineRefresh } from './refresh';

export const metadata = { title: 'Online users', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Admin-only presence shows the latest page without keeping a browsing history. */
export default async function OnlinePage() {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const active = await withTimeout(onlineUsers(), 2500, null);
  const needsProfiles = active?.some((student) => !student.photo || !student.name || student.name === student.login);
  const ranking = needsProfiles ? await withTimeout(loadRankingDataset(), 1500, { status: 'unavailable' } as const) : null;
  const users = active && ranking?.status === 'ready' ? fillOnlineProfiles(active, [...ranking.data.students, ...ranking.data.blackholed]) : active;
  return <main className="shell of fa on">
    <header className="of-head"><div><h1>Online users</h1><p>Signed-in students active in the last 2 minutes · Refreshes every 30 seconds</p></div></header>
    <AdminTabs current="/admin/online"/>
    <OnlineRefresh/>
    <section className="st-card" aria-labelledby="on-title">
      <header><h2 id="on-title">Online now</h2>{users && <span className="st-note-chip">{users.length}{users.length === 300 ? '+' : ''} students</span>}</header>
      {users === null ? <p className="fa-empty">Online users are temporarily unavailable.</p> : !users.length ? <p className="fa-empty">No students online right now.</p> : <div className="on-grid">{users.map((student) => <article key={student.id} className="on-card">
        <Avatar login={student.login} name={student.name} src={intraPhotoUrl(Number(student.id), student.photo)} size={48}/>
        <div className="on-details"><h3>{student.name || student.login}</h3><span>@{student.login}</span><p>Visiting <strong>{student.path}</strong></p></div>
        <a className="pl-chip on-intra" href={`https://profile.intra.42.fr/users/${encodeURIComponent(student.login)}`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${student.login} on Intra`}>Intra <ArrowUpRight size={14}/></a>
      </article>)}</div>}
    </section>
    <p className="ao-foot">Only visible tabs report activity. Page names exclude search terms and student profile identities. Missing profile details use the shared student rankings when available.</p>
  </main>;
}
