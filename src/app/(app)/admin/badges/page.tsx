import { notFound } from 'next/navigation';
import { z } from 'zod';
import { CustomBadge } from '@/components/custom-badge';
import { Plus, Trash } from '@/components/icons';
import { listCustomBadges } from '@/lib/custom-badges';
import { DEFAULT_BADGE_COLOR } from '@/lib/custom-badge-color';
import { BADGE_ICONS } from '@/lib/custom-badge-rules';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { AdminTabs } from '../admin-tabs';
import { removeBadge, saveBadge } from './actions';

export const metadata = { title: 'Custom badges', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const notices = { saved: 'Badge saved.', removed: 'Badge removed.', invalid: 'Check the 42 login, badge name, icon and color.', unavailable: 'The change could not be saved. Try again when the database is available.' };
const resultSchema = z.enum(['saved', 'removed', 'invalid', 'unavailable']);

/** Lets admins recognize students directly from the existing admin console. */
export default async function BadgesAdminPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const [assignments, query] = await Promise.all([listCustomBadges(), searchParams]);
  const result = resultSchema.safeParse(query.result);
  return <main className="shell of fa cb">
    <header className="of-head"><h1>Custom badges</h1><p>Assign badges by 42 login. They appear on Student Rankings and My Race.</p></header>
    <AdminTabs current="/admin/badges"/>
    {result.success && <p className={`ac-notice is-${result.data}`} role="status">{notices[result.data]}</p>}
    {assignments === null ? <p className="fa-empty">Custom badges are unavailable. Check the database connection.</p> : <>
      <form action={saveBadge} className="ac-add cb-form">
        <label>42 login<input name="login" required minLength={2} maxLength={40} pattern={'[A-Za-z0-9_.\\-]+'} placeholder="jdoe"/></label>
        <label>Badge name<input name="label" required maxLength={24} placeholder="Community Helper"/></label>
        <div className="cb-appearance">
          <label>Icon<select name="icon">{Object.entries(BADGE_ICONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Color<input name="color" type="color" defaultValue={DEFAULT_BADGE_COLOR}/></label>
        </div>
        <button type="submit"><Plus size={15}/>Assign badge</button>
      </form>
      {assignments.length === 0 ? <p className="fa-empty">No custom badges assigned yet.</p> : <div className="ac-table-wrap">
        <table className="ex-table ac-table" aria-label="Assigned badges">
          <thead><tr><th scope="col">42 login</th><th scope="col">Badge</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{assignments.map((badge) => <tr key={`${badge.login}:${badge.badge_key}`}>
            <td><strong>{badge.login}</strong><small>Assigned by {badge.assigned_by}</small></td><td><CustomBadge badge={badge}/></td>
            <td><form action={removeBadge}>
              <input type="hidden" name="login" value={badge.login}/><input type="hidden" name="badgeKey" value={badge.badge_key}/>
              <button type="submit" className="ac-remove" aria-label={`Remove ${badge.label} from ${badge.login}`}><Trash size={15}/></button>
            </form></td>
          </tr>)}</tbody>
        </table>
      </div>}
    </>}
  </main>;
}
