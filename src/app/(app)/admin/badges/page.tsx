import { isDemo } from '@/lib/demo';
import { PreviewBar, sampleStudents, type PreviewParams } from '../preview';
import { Avatar } from '@/components/avatar';
import { adminDirectory } from '../directory';
import { LoginPicker } from '../login-picker';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { CustomBadge } from '@/components/custom-badge';
import { Pencil, Trash } from '@/components/icons';
import { demoBadges, listCustomBadges } from '@/lib/custom-badges';
import { BadgeEditor } from './editor';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { AdminTabs } from '../admin-tabs';
import { removeBadge, saveBadge } from './actions';

export const metadata = { title: 'Custom badges', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const notices = { saved: 'Badge saved.', removed: 'Badge removed.', invalid: 'Check the 42 login, badge name, icon and color.', unavailable: 'The change could not be saved. Try again when the database is available.' };
const resultSchema = z.enum(['saved', 'removed', 'invalid', 'unavailable']);

/** Lets admins recognize students directly from the existing admin console. */
export default async function BadgesAdminPage({ searchParams }: { searchParams: Promise<PreviewParams & { result?: string }> }) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const preview = isDemo() || (await searchParams).preview === '1';
  const [directory, saved, query] = await Promise.all([preview ? new Map(sampleStudents().map(student => [student.login, null])) : adminDirectory(), preview ? null : listCustomBadges(), searchParams]);
  const sample = saved === null;
  const assignments = saved ?? demoBadges();
  const result = resultSchema.safeParse(query.result);
  return <div className="shell ad-layout">
    <AdminTabs preview={preview} current="/admin/badges"/>
    <main className="of fa cb">
      <PreviewBar sample={sample} path="/admin/badges"/>
      {result.success && <p className={`ac-notice is-${result.data}`} role="status">{notices[result.data]}</p>}
        <form action={saveBadge} className="ac-add cb-form">
          <LoginPicker directory={directory}/>
          <BadgeEditor disabled={saved === null}/>
        </form>
        {assignments.length === 0 ? <p className="fa-empty">No custom badges assigned yet.</p> : <div className="ac-table-wrap">
          <table className="ex-table ac-table" aria-label="Assigned badges">
            <thead><tr><th scope="col">42 login</th><th scope="col">Badge</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{assignments.map((badge) => <tr key={`${badge.login}:${badge.badge_key}`}>
              <td><div className="ad-person">
                <Avatar login={badge.login} src={directory.get(badge.login)} size={36}/>
                <div><strong>{badge.login}</strong><small>Assigned by {badge.assigned_by}</small></div>
              </div></td>
              <td><details className="cb-edit">
                <summary><CustomBadge badge={badge}/><Pencil size={15}/><span className="sr-only">Edit badge for {badge.login}</span></summary>
                <form action={saveBadge} key={badge.icon + badge.color}>
                  <input type="hidden" name="login" value={badge.login}/>
                  <input type="hidden" name="label" value={badge.label}/>
                  <BadgeEditor initial={badge} disabled={saved === null}/>
                </form>
              </details></td>
              <td><form action={removeBadge}>
                <input type="hidden" name="login" value={badge.login}/><input type="hidden" name="badgeKey" value={badge.badge_key}/>
                <button disabled={saved === null} type="submit" className="ac-remove" aria-label={`Remove ${badge.label} from ${badge.login}`}><Trash size={15}/></button>
              </form></td>
            </tr>)}</tbody>
          </table>
        </div>}
      </main>
  </div>;
}
