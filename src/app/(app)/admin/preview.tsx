import Link from 'next/link';
import { demoDataset, isDemo } from '@/lib/demo';
import type { FeedbackEntry } from '@/lib/feedback';
import type { RankTestSummary } from '@/lib/rank-test';
import type { UserControl } from '@/lib/user-controls';

export type PreviewParams = { preview?: string };

/** Keeps sample data clearly identified even on pages without storage. */
export function PreviewBar({ sample, path }: { sample: boolean; path: string }) {
  return <div className="as-status ad-preview">
    {sample && <strong>Sample data</strong>}
    {!isDemo() && (!sample || process.env.DATABASE_URL || path === '/admin/access' || path === '/admin/form') && <Link href={sample ? path : path + '?preview=1'} scroll={false}>{sample ? 'Exit preview' : 'Preview sample'}</Link>}
  </div>;
}

/** Reuses the fictional campus roster so previews never need a live student lookup. */
export function sampleStudents() {
  return demoDataset().students.slice(0, 8).map(({ login, displayName, id }) => ({ login, name: displayName, id: String(id) }));
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();

/** Gives each feedback filter examples from both phone and desktop layouts. */
export function sampleFeedback(): FeedbackEntry[] {
  const messages = [
    'The campus filter closes when I rotate my phone. Can it keep my selection?',
    'Could we pin favorite students to the top of the leaderboard?',
    'The weekly activity chart helped me plan my next project. Thank you!',
    'The XP calculator resets my level when I go back from a profile.',
    'I’d love a comparison between this week and last week on My journey.',
    'The new mobile navigation is much easier to use between evaluations.',
  ];
  return sampleStudents().slice(0, messages.length).map(({ login }, i) => ({
    id: i, login: i === 2 ? null : login, kind: (['bug', 'idea', 'other'] as const)[i % 3],
    message: messages[i], page: ['/ranks', '/ranks', '/stats', '/xp', '/me', '/corrections'][i],
    screen: i % 2 ? '1440 × 900' : '390 × 844', createdAt: ago([4, 23, 46, 120, 240, 1440][i]),
  }));
}

/** Derives both experiment groups from the same sample responses shown in the table. */
export function sampleExperiment() {
  const people = sampleStudents().map(({ login }, i) => ({
    login, variant: i % 2 ? 'infinite' as const : 'pages' as const,
    choice: ([ 'keep', 'switch', null, 'keep', 'keep', null, 'switch', 'switch' ] as const)[i],
    views: i + 2, firstSeen: ago(1500 + i * 40), answeredAt: i === 2 || i === 5 ? null : ago(60 + i * 15),
  }));
  const summary = (['pages', 'infinite'] as const).map((variant): RankTestSummary => {
    const group = people.filter(person => person.variant === variant);
    const keep = group.filter(person => person.choice === 'keep').length;
    const switched = group.filter(person => person.choice === 'switch').length;
    return { variant, seen: group.length, keep, switched, answered: keep + switched, avgViews: group.reduce((sum, person) => sum + person.views, 0) / group.length };
  });
  return { summary, people };
}

/** Shows role combinations without exposing real access settings. */
export function sampleControls(): UserControl[] {
  return sampleStudents().map(({ login }, i) => ({
    login, admin: i === 0, allowed: i !== 4, hacker: i === 2 || i === 3, anonymized: i === 5, source: 'environment', updatedAt: null,
  }));
}
