import { isDemo } from '@/lib/demo';
import { PreviewBar, sampleControls, type PreviewParams } from '../preview';
import { Avatar } from '@/components/avatar';
import { adminDirectory } from '../directory';
import { LoginPicker } from '../login-picker';
import { notFound } from 'next/navigation';
import { ShieldCheck, Plus, Trash } from '@/components/icons';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin, listUserControls } from '@/lib/user-controls';
import { pendingHideRequests } from '@/lib/hide-requests';
import { requestsFirst } from '@/lib/hide-request-rules';
import { timeAgo } from '@/lib/time';
import { AdminTabs } from '../admin-tabs';
import { addManagedUser, removeManagedUser, updateUserControl } from './actions';

export const metadata = { title: 'User access', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const notices: Record<string, string> = { saved: 'User setting updated.', added: 'User added.', removed: 'Database overrides removed.', invalid: 'Enter a valid 42 login.', self: 'You cannot revoke or anonymize your own active admin account.', unavailable: 'The change could not be saved. Check DATABASE_URL.' };

function Toggle({ disabled, login, field, value, label }: { disabled: boolean; login: string; field: 'admin' | 'hacker' | 'anonymized' | 'allowed'; value: boolean; label: string }) {
  return <form action={updateUserControl}><input type="hidden" name="login" value={login}/><input type="hidden" name="field" value={field}/><input type="hidden" name="value" value={String(!value)}/><button disabled={disabled} type="submit" className="ac-toggle" data-on={value || undefined} aria-pressed={value}><i/><span>{label}</span></button></form>;
}

/** A pending "Remove me" request: applied by turning on Anonymous, which also closes it. */
function RemovalRequest({ reason, requestedAt }: { reason: string; requestedAt: string }) {
  return <div className="ac-request"><span className="ac-request-badge"><Trash size={12}/>Requested deletion</span><time dateTime={requestedAt}>{timeAgo(requestedAt)}</time><p>{reason}</p></div>;
}

/** Admin-only role and access controls backed by Neon with environment fallbacks. */
export default async function AccessAdminPage({ searchParams }: { searchParams: Promise<PreviewParams & { result?: string }> }) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const query = await searchParams;
  const preview = isDemo() || query.preview === '1';
  const sample = preview;
  const [directory, requests] = await Promise.all([sample ? new Map(sampleControls().map(row => [row.login, null])) : adminDirectory(), sample ? new Map<string, never>() : pendingHideRequests()]);
  const controls = sample ? sampleControls() : requestsFirst(await listUserControls([...requests.keys()]), new Set(requests.keys()));
  return <div className="shell ad-layout">
    <AdminTabs preview={preview} current="/admin/access"/>
    <main className="of fa ac">
      <PreviewBar sample={sample} path="/admin/access"/>
      {query.result && notices[query.result] && <p className={`ac-notice is-${query.result}`}>{notices[query.result]}</p>}
      {sample && <p className="ad-hint">Sample permissions are read-only.</p>}
      <form action={addManagedUser} className="ac-add"><span className="ad-tile" data-tone="indigo"><ShieldCheck size={17}/></span><LoginPicker directory={directory}/><button disabled={sample} type="submit"><Plus size={15}/>Add user</button></form>
      <div className="ac-table-wrap"><table className="ex-table ac-table"><thead><tr><th>User</th><th>Site access</th><th>Admin</th><th>Hacker</th><th>Anonymous</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
        {controls.map((control) => <tr key={control.login}>
          <td><div className="ad-person"><Avatar login={control.login} src={control.anonymized ? null : directory.get(control.login)} size={36}/><div><strong>{control.login}</strong><small>{sample ? 'Sample student' : control.source === 'database' ? 'Database override' : 'Environment default'}</small></div></div>{!control.anonymized && requests.has(control.login) && <RemovalRequest {...requests.get(control.login)!}/>}</td>
          <td data-label="Site access"><Toggle disabled={sample} login={control.login} field="allowed" value={control.allowed} label={control.allowed ? 'Allowed' : 'Blocked'}/></td>
          <td data-label="Admin"><Toggle disabled={sample} login={control.login} field="admin" value={control.admin} label={control.admin ? 'Admin' : 'User'}/></td>
          <td data-label="Hacker"><Toggle disabled={sample} login={control.login} field="hacker" value={control.hacker} label={control.hacker ? 'Credited' : 'No'}/></td>
          <td data-label="Anonymous"><Toggle disabled={sample} login={control.login} field="anonymized" value={control.anonymized} label={control.anonymized ? 'Hidden' : 'Visible'}/></td>
          <td><form action={removeManagedUser}><input type="hidden" name="login" value={control.login}/><button disabled={sample} className="ac-remove" type="submit" aria-label={`Remove database overrides for ${control.login}`} title="Restore environment defaults"><Trash size={15}/></button></form></td>
        </tr>)}
      </tbody></table></div>
      <p className="ao-foot">Changes take effect across app instances within about 30 seconds. Removing a row restores its environment-variable defaults. Turn on Anonymous to apply a deletion request.</p>
      </main>
  </div>;
}
