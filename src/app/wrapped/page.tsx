import Link from 'next/link';
import localFont from 'next/font/local';
import { KiwiNote } from '@/components/kiwi-guide';
import { WrappedStory } from '@/components/wrapped-story';
import { intraPhotoUrl } from '@/lib/avatars/intra-photo';
import { loadCorrectorYear, loadDefensesYear } from '@/lib/corrector-profile';
import { loadRankingDataset } from '@/lib/dataset';
import { requireStudent } from '@/lib/guard';
import { loadJourney } from '@/lib/journey';
import { loadNeighbors, loadPresence } from '@/lib/presence';
import { cardData } from '@/lib/rank-card';
import { siteUrl } from '@/lib/site';
import { withTimeout } from '@/lib/timeout';
import { buildWrapped, wrappedYear, type WrappedPerson } from '@/lib/wrapped';
import type { RankingDataset } from '@/lib/dataset';

/**
 * A wide display face for the story numbers and headings, loaded on this page only. Bundled from npm (OFL) rather than
 * next/font/google, so the build never depends on reaching Google Fonts.
 */
const display = localFont({ src: '../../../node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2', weight: '200 900', display: 'swap' });

export const metadata = { title: 'Wrapped', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Other students are named only when the leaderboard shows them too: never anonymous ones, never without the rankings. */
function people(dataset: RankingDataset | null): ((id: number) => WrappedPerson | null) | undefined {
  if (!dataset) return undefined;
  const shown = new Map<number, WrappedPerson>();
  for (const entry of [...dataset.students, ...dataset.blackholed]) if (!entry.anonymous) shown.set(entry.id, { id: entry.id, login: entry.login, photo: intraPhotoUrl(entry.id, entry.photo) });
  return (id) => shown.get(id) ?? null;
}

const Note = ({ title, text }: { title: string; text: string }) => <main className="wr-page wr-empty"><KiwiNote><h2>{title}</h2><p>{text}</p><p><Link href="/leaderboard">Back to the leaderboard</Link></p></KiwiNote></main>;

/**
 * The student's own year as full-screen stories, outside the app layout so nothing but the story shows. Only their own
 * data: the id comes from the session, and nothing is stored.
 */
export default async function WrappedPage() {
  const user = await requireStudent();
  const id = Number(user.id), year = wrappedYear();
  // The journey and logtime are the same cached fetches as My race; rankings are shared; corrections and defenses are cached per year.
  const [journey, rankings, corrector, defenses] = await Promise.all([
    loadJourney(id),
    withTimeout(loadRankingDataset(), 8_000, null),
    withTimeout(loadCorrectorYear(id, year), 6_000, null),
    withTimeout(loadDefensesYear(id, year), 6_000, null),
  ]);
  if (journey.status === 'rate-limited') return <Note title="42 Intra is busy" text="Your Wrapped needs a few 42 requests. Try again in a minute."/>;
  if (journey.status === 'unavailable') return <Note title="Wrapped is not ready" text="We could not read your projects from 42. Try again in a minute."/>;
  // Seat neighbours share the session fetch with presence; both are optional side lookups.
  const [presence, near] = journey.status === 'ready' ? await Promise.all([
    withTimeout(loadPresence(id, journey.journey.start), 8_000, null),
    withTimeout(loadNeighbors(id, journey.journey.start), 8_000, null),
  ]) : [null, null];
  const habits = presence?.status === 'ready' ? presence.presence : null;
  const dataset = rankings?.status === 'ready' ? rankings.data : null;
  const card = dataset ? cardData(dataset, id) : null;
  const wrapped = buildWrapped({
    year, login: user.login, card, corrector, defenses, person: people(dataset),
    photo: card ? intraPhotoUrl(id, card.photo) : null,
    neighbours: near?.status === 'ready' ? near.neighbors.map((neighbour) => ({ id: neighbour.userId, login: neighbour.login, photo: neighbour.photo, hours: neighbour.hours })) : null,
    journey: journey.status === 'ready' ? journey.journey : null,
    daily: habits?.days ?? null, habits: habits ? { hours: habits.hours, seat: habits.seats[0] ?? null } : null,
  });
  return <main className="wr-page">
    <h1 className="sr-only">Your {year} Wrapped</h1>
    <WrappedStory wrapped={wrapped} site={siteUrl.host.replace(/^www\./, '')} display={display.style.fontFamily}/>
  </main>;
}
