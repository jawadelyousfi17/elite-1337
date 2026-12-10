import type { Journey, Stop } from './journey';
import type { CorrectorProfile } from './corrector-profile';
import type { CardData } from './rank-card';
import { topPercent } from './ranking';
import type { WrappedTheme, WrappedVariant } from './wrapped-themes';

export type WrappedRow = { label: string; value: string };
/** One story page. The player and the share image both draw from it, so what is shared is what was seen. */
export type WrappedSlide = { id: string; theme: WrappedTheme; variant: WrappedVariant; eyebrow: string; big: string; title: string; caption?: string; rows?: WrappedRow[]; face?: string | null };
export type Wrapped = { year: number; login: string; slides: WrappedSlide[] };

/** Recent habits from raw sessions (only the last 90 days are fetched): logtime per hour of the day (Morocco time) and the most used seat. */
export type WrappedHabits = { hours: number[]; seat: { host: string; hours: number } | null };
/** `daily` is the student's own logtime in hours per day ("2026-03-04"), as 42's locations_stats gives it. */
/** Another student who may be named: only students shown on the leaderboard (never anonymous ones), with a signed photo link. */
export type WrappedPerson = { id: number; login: string; photo: string | null };
export type WrappedNeighbour = WrappedPerson & { hours: number };
/**
 * `photo` is the student's own signed photo link; `person` looks up another student who may be named (null hides them);
 * `neighbours` sat beside the student over the last 90 days; `defenses` counts their own evaluated work that year.
 */
export type WrappedInput = {
  year: number; login: string; card: CardData | null; journey: Journey | null; corrector: CorrectorProfile | null; daily?: Record<string, number> | null; habits?: WrappedHabits | null;
  photo?: string | null; person?: (id: number) => WrappedPerson | null; neighbours?: WrappedNeighbour[] | null; defenses?: number | null;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** A day counts toward a streak from 15 minutes on campus, the same rule as My race. */
const STREAK_HOURS = .25;
const DAY = 86_400_000;
const inYear = (at: string, year: number) => new Date(at).getUTCFullYear() === year;

/** January still belongs to the year before: the new year has nothing to tell yet. */
export function wrappedYear(now = new Date()): number {
  return now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
}

/** Wrapped is announced (landing and navbar badges) in December and January; the page itself always works. */
export function wrappedSeason(now = new Date()): boolean {
  return now.getUTCMonth() === 11 || now.getUTCMonth() === 0;
}

/** What a student did in one year, read from their journey: only hurdles passed that year count. */
export function yearHighlights(journey: Journey | null, year: number) {
  const done = (journey?.stops ?? []).filter((stop) => stop.passed && !stop.pending && inYear(stop.at, year));
  const projects = done.filter((stop) => !stop.exam), exams = done.filter((stop) => stop.exam);
  const tries = (journey?.stops ?? []).flatMap((stop) => stop.attempts).filter((attempt) => !attempt.passed && inYear(attempt.at, year)).length;
  const toughest = done.reduce<Stop | null>((top, stop) => stop.attempts.length > 1 && (!top || stop.attempts.length > top.attempts.length) ? stop : top, null);
  const months = new Array<number>(12).fill(0);
  for (const stop of done) months[new Date(stop.at).getUTCMonth()]++;
  const busiest = Math.max(...months) > 0 ? months.indexOf(Math.max(...months)) : null;
  return { projects, exams, tries, toughest, busiest: busiest === null ? null : { month: MONTHS[busiest], count: months[busiest] } };
}

const dayName = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;
const hours = (value: number) => { const minutes = Math.round(value * 60); return value >= 100 ? `${Math.round(value)}h` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`; };

/** A year of logtime: total, days on campus, the longest run of days in a row, and the busiest day, weekday and month. Null under an hour. */
export function logtimeYear(daily: Record<string, number> | null | undefined, year: number) {
  const days = Object.entries(daily ?? {}).filter(([date, h]) => date.startsWith(`${year}-`) && h > 0).sort(([a], [b]) => a.localeCompare(b));
  const total = days.reduce((sum, [, h]) => sum + h, 0);
  if (total < 1) return null;
  const active = days.filter(([, h]) => h >= STREAK_HOURS).map(([date]) => date);
  let streak = { days: 0, from: '', to: '' }, run = 0, start = '', previous = 0;
  for (const date of active) {
    const time = Date.parse(`${date}T00:00:00Z`);
    if (run && time - previous === DAY) run++; else { run = 1; start = date; }
    if (run > streak.days) streak = { days: run, from: start, to: date };
    previous = time;
  }
  const weekdays = new Array<number>(7).fill(0), months = new Array<number>(12).fill(0);
  for (const [date, h] of days) { weekdays[(new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7] += h; months[Number(date.slice(5, 7)) - 1] += h; }
  const best = days.reduce((top, entry) => entry[1] > top[1] ? entry : top);
  return {
    total, activeDays: active.length, streak, best: { date: best[0], hours: best[1] },
    weekday: { day: WEEKDAYS[weekdays.indexOf(Math.max(...weekdays))], hours: Math.max(...weekdays) }, month: { name: MONTHS[months.indexOf(Math.max(...months))], hours: Math.max(...months) },
  };
}

/** The hour of the day with the most logtime, and what kind of student that makes them. Null under an hour in total. */
export function favouriteHour(hours: number[]): { hour: number; label: string; mood: string } | null {
  if (hours.reduce((sum, h) => sum + h, 0) < 1) return null;
  const hour = hours.indexOf(Math.max(...hours));
  const mood = hour < 5 ? 'Night owl. The clusters are all yours.' : hour < 10 ? 'Early bird. First seat, first push.' : hour < 14 ? 'Morning person. Fresh mind, clean code.' : hour < 18 ? 'Afternoon grinder. Steady all day.' : 'Evening coder. Best ideas after sunset.';
  return { hour, label: `${String(hour).padStart(2, '0')}:00`, mood };
}

/** The student who passed the most projects with them that year; failed tries and exams do not count. Ties go to the latest. */
export function bestTeammate(journey: Journey | null, year: number, login: string): { id: number; login: string; projects: number } | null {
  const counts = new Map<number, { id: number; login: string; projects: number; last: number }>();
  for (const stop of journey?.stops ?? []) {
    if (!stop.passed || stop.pending || stop.exam || !inYear(stop.at, year)) continue;
    for (const mate of stop.mates ?? []) {
      if (mate.login === login) continue;
      const entry = counts.get(mate.id) ?? { id: mate.id, login: mate.login, projects: 0, last: 0 };
      entry.projects++; entry.last = Math.max(entry.last, Date.parse(stop.at));
      counts.set(mate.id, entry);
    }
  }
  const best = [...counts.values()].sort((a, b) => b.projects - a.projects || b.last - a.last)[0];
  return best ? { id: best.id, login: best.login, projects: best.projects } : null;
}

/** The student's own year as story pages; pages with nothing to say are left out, so every story stays positive. */
export function buildWrapped({ year, login, card, journey, corrector, daily, habits, photo = null, person, neighbours, defenses }: WrappedInput): Wrapped {
  const h = yearHighlights(journey, year), time = logtimeYear(daily, year), hour = habits ? favouriteHour(habits.hours) : null;
  const slides: WrappedSlide[] = [{ id: 'intro', theme: 'black', variant: 'intro', eyebrow: 'elite-1337 Wrapped', big: String(year), title: `${login}, this was your year in the Common Core.`, caption: 'Tap to go on. Share any page as a story.' }];

  slides.push(h.projects.length
    ? { id: 'projects', theme: 'mint', variant: 'stat', eyebrow: 'Projects', big: String(h.projects.length), title: `${h.projects.length === 1 ? 'project' : 'projects'} validated in ${year}`, rows: h.projects.slice(-4).reverse().map((stop) => ({ label: stop.project, value: stop.attempts.at(-1)?.mark != null ? String(stop.attempts.at(-1)!.mark) : 'OK' })) }
    : { id: 'projects', theme: 'mint', variant: 'stat', eyebrow: 'Projects', big: '0', title: `projects validated in ${year}`, caption: 'Every circle starts with the first push. Next year is yours.' });
  if (h.exams.length) slides.push({ id: 'exams', theme: 'lilac', variant: 'stat', eyebrow: 'Exams', big: String(h.exams.length), title: `${h.exams.length === 1 ? 'exam' : 'exams'} passed`, rows: h.exams.slice(-3).reverse().map((stop) => ({ label: stop.project, value: stop.attempts.at(-1)?.mark != null ? String(stop.attempts.at(-1)!.mark) : 'OK' })) });
  if (h.toughest) slides.push({ id: 'toughest', theme: 'peach', variant: 'ring', eyebrow: 'Never gave up', big: `${h.toughest.attempts.length} tries`, title: `${h.toughest.project} pushed back.`, caption: `You came back ${plural(h.toughest.attempts.length - 1, 'time')} and passed it.` });
  if (h.busiest) slides.push({ id: 'month', theme: 'sky', variant: 'stat', eyebrow: 'Busiest month', big: h.busiest.month, title: h.busiest.count === 1 ? '1 project or exam validated' : `${h.busiest.count} projects and exams validated`, caption: 'Your peak of the year.' });

  if (time) {
    slides.push({ id: 'logtime', theme: 'peach', variant: 'stat', eyebrow: 'Logtime', big: hours(time.total), title: `on campus in ${year}`, caption: `${time.total >= 48 ? `That is ${Math.round(time.total / 24)} full days at a workstation, over` : 'Across'} ${plural(time.activeDays, 'day')} on campus.` });
    if (time.streak.days >= 2) slides.push({ id: 'streak', theme: 'lemon', variant: 'ring', eyebrow: 'Longest streak', big: `${time.streak.days} days`, title: 'in a row on campus', caption: `From ${dayName(time.streak.from)} to ${dayName(time.streak.to)}. Unstoppable.` });
    slides.push({ id: 'longest-day', theme: 'mint', variant: 'ring', eyebrow: 'Longest day', big: hours(time.best.hours), title: `on ${dayName(time.best.date)}`, caption: time.best.hours >= 10 ? 'Coffee, code, repeat.' : 'Your biggest day of the year.' });
    slides.push({ id: 'weekday', theme: 'lilac', variant: 'stat', eyebrow: 'Favourite day', big: time.weekday.day, title: 'is your day on campus', caption: `${hours(time.weekday.hours)} of your year landed on a ${time.weekday.day}.` });
    slides.push({ id: 'top-month', theme: 'sky', variant: 'stat', eyebrow: 'Top month on campus', big: time.month.name, title: `${hours(time.month.hours)} at a workstation`, caption: 'Your most present month.' });
  }
  if (hour) slides.push({ id: 'hour', theme: 'black', variant: 'intro', eyebrow: 'Favourite hour', big: hour.label, title: hour.mood, caption: 'From your last 90 days of sessions.' });
  if (habits?.seat && habits.seat.hours >= 5) slides.push({ id: 'seat', theme: 'peach', variant: 'ring', eyebrow: 'Your seat', big: habits.seat.host, title: 'is basically yours', caption: `${hours(habits.seat.hours)} there in the last 90 days.` });

  // People are named only when the leaderboard shows them too.
  const known = (neighbours ?? []).flatMap((neighbour) => { const shown = person?.(neighbour.id); return shown ? [{ ...shown, hours: neighbour.hours }] : []; }).slice(0, 5);
  if (known.length) slides.push({ id: 'neighbours', theme: 'sky', variant: 'stat', eyebrow: 'Seat neighbours', big: known[0].login, face: known[0].photo, title: 'sat beside you the most', caption: `${hours(known[0].hours)} side by side in the last 90 days.`, rows: known.slice(1).map((other, index) => ({ label: `#${index + 2} ${other.login}`, value: hours(other.hours) })) });
  const mate = bestTeammate(journey, year, login), shownMate = mate && person?.(mate.id);
  if (mate && shownMate) slides.push({ id: 'teammate', theme: 'lilac', variant: 'ring', eyebrow: 'Best teammate', big: shownMate.login, face: shownMate.photo, title: `${plural(mate.projects, 'project')} validated together`, caption: 'Find them and say thanks.' });

  if (card) {
    const top = topPercent(card.globalRank, card.globalSize);
    slides.push({ id: 'level', theme: 'black', variant: 'ring', eyebrow: 'Level', big: card.level.toFixed(2), title: 'your level today', caption: `Top ${top}% of all 1337 in the Common Core.` });
    const rows: WrappedRow[] = [];
    if (card.campusRank) rows.push({ label: `In ${card.campus}`, value: `#${card.campusRank} of ${card.campusSize}` });
    rows.push({ label: 'All 1337', value: `#${card.globalRank} of ${card.globalSize}` });
    slides.push(card.cohortRank
      ? { id: 'rank', theme: 'mint', variant: 'stat', eyebrow: 'Ranking', big: `#${card.cohortRank}`, title: card.cohort ? `in your ${card.cohort} cohort` : 'in your cohort', caption: `Out of ${card.cohortSize} students.`, rows }
      : { id: 'rank', theme: 'mint', variant: 'stat', eyebrow: 'Ranking', big: `#${card.globalRank}`, title: 'across all 1337', rows: rows.slice(0, -1) });
  }
  if (defenses) slides.push({ id: 'defenses', theme: 'mint', variant: 'ring', eyebrow: 'Defenses', big: String(defenses), title: `times your work was evaluated in ${year}`, caption: 'Every push, someone checked it. Every defense, you grew.' });
  if (corrector?.evaluations) {
    slides.push({ id: 'corrections', theme: 'sky', variant: 'ring', eyebrow: 'Corrections', big: String(corrector.evaluations), title: `${corrector.evaluations === 1 ? 'evaluation' : 'evaluations'} you did in ${year}`, caption: 'Every one of them helped a peer move on.' });
    const share = Math.round(corrector.returned / corrector.evaluations * 100);
    slides.push(corrector.returned
      ? { id: 'returned', theme: 'peach', variant: 'ring', eyebrow: 'Projects returned', big: String(corrector.returned), title: `${corrector.returned === 1 ? 'project' : 'projects'} you sent back`, caption: `${share}% of your evaluations. ${share <= 25 ? 'Fair, not harsh.' : 'Tough, but someone has to be.'}` }
      : { id: 'returned', theme: 'peach', variant: 'ring', eyebrow: 'Projects returned', big: '0', title: 'projects you sent back', caption: 'Every project you evaluated passed. Kind soul.' });
  }
  if (corrector?.rating != null && corrector.rated >= 3) slides.push({ id: 'corrector', theme: 'lilac', variant: 'stat', eyebrow: 'As a corrector', big: corrector.rating.toFixed(1), title: 'out of 5 from the students you evaluated', caption: `Across ${plural(corrector.rated, 'rating')} in ${year}.` });

  const summary: WrappedRow[] = [];
  if (card) summary.push({ label: 'Level', value: card.level.toFixed(2) });
  summary.push({ label: 'Projects', value: String(h.projects.length) });
  if (time) summary.push({ label: 'Logtime', value: hours(time.total) });
  if (time && time.streak.days >= 2) summary.push({ label: 'Longest streak', value: `${time.streak.days} days` });
  if (card?.cohortRank) summary.push({ label: 'Cohort rank', value: `#${card.cohortRank}` });
  else if (card) summary.push({ label: 'Top', value: `${topPercent(card.globalRank, card.globalSize)}%` });
  if (h.exams.length) summary.push({ label: 'Exams', value: String(h.exams.length) });
  if (defenses) summary.push({ label: 'Defenses', value: String(defenses) });
  if (corrector?.evaluations) summary.push({ label: 'Evaluations', value: String(corrector.evaluations) });
  slides.push({ id: 'summary', theme: 'black', variant: 'card', eyebrow: `My ${year} Wrapped`, big: login, title: card ? `${card.campus}${card.cohort ? ` · ${card.cohort}` : ''}` : '1337', rows: summary.slice(0, 5), face: photo });
  return { year, login, slides };
}
