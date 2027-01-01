import { Users, ChatText, BarChart, Waves } from '@/components/icons';
import { isDemo } from '@/lib/demo';
import { PreviewBar, sampleExperiment, type PreviewParams } from '../preview';
import { notFound } from 'next/navigation';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { rankTestResults, type RankTestSummary, type ScrollMode } from '@/lib/rank-test';
import { timeAgo } from '@/lib/time';
import { cn } from '@/lib/utils';
import { AdminTabs } from '../admin-tabs';

export const metadata = { title: 'Experiments', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const NAME: Record<ScrollMode, string> = { pages: 'Page numbers', infinite: 'Infinite scroll' };
const pct = (part: number, whole: number) => whole ? `${Math.round(part / whole * 100)}%` : '—';

/** Leaderboard A/B test results, readable only by the logins in ADMIN_LOGINS; everyone else gets a 404. */
export default async function ExperimentsPage({ searchParams }: { searchParams: Promise<PreviewParams> }) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const preview = isDemo() || (await searchParams).preview === '1';
  const live = preview ? null : await rankTestResults();
  const sample = live === null;
  const results = live ?? sampleExperiment();
  const totals = results.summary.reduce((sum, row) => ({ seen: sum.seen + row.seen, answered: sum.answered + row.answered }), { seen: 0, answered: 0 });
  // Final preference: who kept page numbers plus who switched to them, and the same for infinite scroll.
  const prefer = (mode: ScrollMode) => results.summary.reduce((sum, row) => sum + (row.variant === mode ? row.keep : row.switched), 0);

  return <div className="shell ad-layout">
    <AdminTabs preview={preview} current="/admin/experiments"/>
    <main className="of fa">
      <PreviewBar sample={sample} path="/admin/experiments"/>
      <h2 className="ex-sub">Page numbers or infinite scroll</h2>
        <section className="ex-kpis" aria-label="Overall">
          <div><span className="ad-tile" data-tone="green"><Users size={17}/></span><span>Students in the test</span><strong>{totals.seen}</strong></div>
          <div><span className="ad-tile" data-tone="blue"><ChatText size={17}/></span><span>Answered</span><strong>{totals.answered}</strong><small>{pct(totals.answered, totals.seen)} of them</small></div>
          <div><span className="ad-tile" data-tone="violet"><BarChart size={17}/></span><span>Prefer page numbers</span><strong>{prefer('pages')}</strong><small>{pct(prefer('pages'), totals.answered)} of answers</small></div>
          <div><span className="ad-tile" data-tone="orange"><Waves size={17}/></span><span>Prefer infinite scroll</span><strong>{prefer('infinite')}</strong><small>{pct(prefer('infinite'), totals.answered)} of answers</small></div>
        </section>
        <section className="ex-groups" aria-label="By group">{results.summary.map((row) => <Group key={row.variant} row={row}/>)}</section>
        <h2 className="ex-sub">Students</h2>
        {!results.people.length ? <p className="fa-empty">Nobody opened the leaderboard during the test.</p> : <div className="ex-table-wrap"><table className="ex-table">
          <thead><tr><th>Login</th><th>Got</th><th>Answer</th><th>Visits</th><th>First visit</th><th>Answered</th></tr></thead>
          <tbody>{results.people.map((person) => <tr key={person.login}>
            <td>{sample ? person.login : <a href={`https://profile.intra.42.fr/users/${encodeURIComponent(person.login)}`} target="_blank" rel="noreferrer">{person.login}</a>}</td>
            <td data-label="Group">{NAME[person.variant]}</td>
            <td data-label="Answer">{person.choice ? <span className={cn('ex-choice', `is-${person.choice}`)}>{person.choice === 'keep' ? 'Kept it' : 'Switched'}</span> : <span className="ex-muted">—</span>}</td>
            <td data-label="Visits">{person.views}</td>
            <td data-label="First visit" title={person.firstSeen}>{timeAgo(person.firstSeen)}</td>
            <td data-label="Answered" title={person.answeredAt ?? ''}>{person.answeredAt ? timeAgo(person.answeredAt) : <span className="ex-muted">never</span>}</td>
          </tr>)}</tbody>
        </table></div>}
      </main>
  </div>;
}

function Group({ row }: { row: RankTestSummary }) {
  return <article className="ex-group">
    <h2>{NAME[row.variant]}</h2>
    <p className="ex-muted">{row.seen} {row.seen === 1 ? 'student' : 'students'} · {row.avgViews.toFixed(1)} visits each on average</p>
    <div className="ex-bar" role="img" aria-label={`${row.keep} kept, ${row.switched} switched, ${row.seen - row.answered} not answered`}>
      <i className="is-keep" style={{ flexGrow: row.keep }}/><i className="is-switch" style={{ flexGrow: row.switched }}/><i className="is-none" style={{ flexGrow: row.seen - row.answered }}/>
    </div>
    <ul className="ex-legend">
      <li><i className="is-keep"/>Kept it <b>{row.keep}</b> <span>{pct(row.keep, row.answered)}</span></li>
      <li><i className="is-switch"/>Switched <b>{row.switched}</b> <span>{pct(row.switched, row.answered)}</span></li>
      <li><i className="is-none"/>No answer <b>{row.seen - row.answered}</b></li>
    </ul>
  </article>;
}
