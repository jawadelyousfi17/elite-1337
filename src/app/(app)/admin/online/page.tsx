import { onlineCampuses } from '@/lib/online-campuses';
import { demoDataset, isDemo } from '@/lib/demo';
import { PreviewBar, type PreviewParams } from '../preview';
import { notFound } from 'next/navigation';
import { StudentList } from './student-list';
import { Waves } from '@/components/icons';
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
export default async function OnlinePage({ searchParams }: { searchParams: Promise<PreviewParams> }) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const preview = isDemo() || (await searchParams).preview === '1';
  const live = preview ? null : await withTimeout(onlineUsers(), 2500, null);
  const sample = live === null;
  const demo = sample ? demoDataset() : null;
  const active = live ?? (demo?.students ?? []).slice(0, 100).map(({ id, login, displayName }, index) => ({
    id: String(id), login, name: displayName,
    photo: null, path: ['/ranks', '/stats', '/xp', '/me', '/corrections'][index % 5], seenAt: new Date().toISOString(),
  }));
  const ranking = !sample && active.length ? await withTimeout(loadRankingDataset(), 1500, { status: 'unavailable' } as const) : null;
  const dataset = demo ?? (ranking?.status === 'ready' ? ranking.data : null);
  const profiles = dataset ? [...dataset.students, ...dataset.blackholed] : [];
  const users = sample ? active : fillOnlineProfiles(active, profiles);
  const groups = onlineCampuses(users, profiles, dataset?.campuses ?? []);
  const campuses = groups.filter(group => group.ranked);
  const leaders = campuses.filter(group => group.students.length === campuses[0].students.length);
  const topCount = leaders[0]?.students.length ?? 0;
  return <div className="shell ad-layout">
    <AdminTabs preview={preview} current="/admin/online"/>
    <main className="of fa on">
      <PreviewBar sample={sample} path="/admin/online"/>
      {!sample && <OnlineRefresh/>}
      <section className="on-overview" aria-label="Campus activity">
        <div className="on-total"><span className="ad-tile" data-tone="blue"><Waves size={17}/></span>
          <div><strong>{users.length}{users.length === 300 ? '+' : ''}</strong><span>{sample ? 'Sample sessions' : 'Online now'}</span></div>
        </div>
        <div className="on-leader">
          <small>{leaders.length > 1 ? 'Tied for most active' : 'Most active campus'}</small>
          <strong>{leaders.map(group => group.name).join(' · ') || 'No campus data'}</strong>
          {topCount > 0 && <span>{topCount} online{leaders.length > 1 ? ' each' : ''} · {Math.round(100 * topCount / users.length)}% of sessions{leaders.length > 1 ? ' each' : ''}</span>}
        </div>
      </section>
      <StudentList sample={sample} campuses={groups.map(group => ({ key: group.key, name: group.name, count: group.students.length }))}
        students={groups.flatMap(group => group.students.map(student => ({
          login: student.login, name: student.name, path: student.path, campus: group.key,
          photo: sample ? null : intraPhotoUrl(Number(student.id), student.photo),
        })))}/>
      <p className="ao-foot">Activity covers the last two minutes, up to 300 students. Only students with a single known campus count toward the lead.</p>
      </main>
  </div>;
}
