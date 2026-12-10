import { describe, expect, it } from 'vitest';
import type { Journey, Stop } from './journey';
import type { CardData } from './rank-card';
import { bestTeammate, buildWrapped, favouriteHour, logtimeYear, wrappedSeason, wrappedYear, yearHighlights } from './wrapped';
import { LOGO_UNITS, countUp, drawLogo, fit, wrapLines } from './wrapped-canvas';

const stop = (project: string, at: string, marks: (number | null)[], extra: Partial<Stop> = {}): Stop => ({
  project, slug: project.toLowerCase(), exam: false, pending: false, gapDays: 0, at,
  attempts: marks.map((mark, index) => ({ at: index === marks.length - 1 ? at : '2026-01-02T00:00:00Z', passed: index === marks.length - 1 && mark !== null && mark >= 0, mark })),
  passed: true, ...extra,
});
const journey = (stops: Stop[]): Journey => ({ start: '2025-10-01T00:00:00Z', stops, fell: null, now: '2026-12-10T00:00:00Z' });
const card: CardData = { login: 'kiwi', level: 7.42, campus: 'Khouribga', cohort: 'Oct 2025', cohortRank: 12, cohortSize: 300, campusRank: 40, campusSize: 900, globalRank: 120, globalSize: 3000, photo: null, status: null };

describe('wrappedSeason', () => {
  it('announces Wrapped in December and January only', () => {
    expect(wrappedSeason(new Date('2026-12-10T00:00:00Z'))).toBe(true);
    expect(wrappedSeason(new Date('2027-01-20T00:00:00Z'))).toBe(true);
    expect(wrappedSeason(new Date('2026-06-01T00:00:00Z'))).toBe(false);
  });
});

describe('wrappedYear', () => {
  it('keeps January for the year before', () => {
    expect(wrappedYear(new Date('2027-01-15T00:00:00Z'))).toBe(2026);
    expect(wrappedYear(new Date('2026-12-10T00:00:00Z'))).toBe(2026);
  });
});

describe('yearHighlights', () => {
  const stops = [
    stop('Libft', '2025-12-20T00:00:00Z', [125]),
    stop('ft_printf', '2026-03-03T00:00:00Z', [100]),
    stop('get_next_line', '2026-03-20T00:00:00Z', [0, 0, 112]),
    stop('Exam Rank 02', '2026-05-01T00:00:00Z', [100], { exam: true }),
    stop('push_swap', '2026-06-01T00:00:00Z', [], { passed: false, pending: true }),
  ];
  const h = yearHighlights(journey(stops), 2026);

  it('counts only what was passed in that year', () => {
    expect(h.projects.map((s) => s.project)).toEqual(['ft_printf', 'get_next_line']);
    expect(h.exams.map((s) => s.project)).toEqual(['Exam Rank 02']);
    expect(h.tries).toBe(2);
  });

  it('finds the toughest project and the busiest month', () => {
    expect(h.toughest?.project).toBe('get_next_line');
    expect(h.busiest).toEqual({ month: 'March', count: 2 });
  });
});

describe('buildWrapped', () => {
  it('builds every page for a busy year and ends on the summary', () => {
    const { slides } = buildWrapped({ year: 2026, login: 'kiwi', card, journey: journey([stop('ft_printf', '2026-03-03T00:00:00Z', [0, 125])]), corrector: { evaluations: 40, returned: 3, rate: .07, rated: 30, rating: 4.8 } });
    expect(slides.map((s) => s.id)).toEqual(['intro', 'projects', 'toughest', 'month', 'level', 'rank', 'corrections', 'returned', 'corrector', 'summary']);
    expect(slides.find((s) => s.id === 'toughest')?.big).toBe('2 tries');
    expect(slides.find((s) => s.id === 'corrections')).toMatchObject({ big: '40', title: 'evaluations you did in 2026' });
    expect(slides.find((s) => s.id === 'returned')).toMatchObject({ big: '3', caption: '8% of your evaluations. Fair, not harsh.' });
    expect(slides.find((s) => s.id === 'rank')).toMatchObject({ big: '#12', title: 'in your Oct 2025 cohort' });
    expect(slides.at(-1)).toMatchObject({ big: 'kiwi', face: null, title: 'Khouribga · Oct 2025' });
  });

  it('leaves out pages with nothing to say', () => {
    const { slides } = buildWrapped({ year: 2026, login: 'kiwi', card: null, journey: null, corrector: { evaluations: 2, returned: 0, rate: 0, rated: 2, rating: 5 } });
    expect(slides.map((s) => s.id)).toEqual(['intro', 'projects', 'corrections', 'returned', 'summary']);
    expect(slides.find((s) => s.id === 'returned')).toMatchObject({ big: '0', caption: 'Every project you evaluated passed. Kind soul.' });
    expect(slides[1]).toMatchObject({ big: '0' });
  });

  it('keeps at most five rows on the summary', () => {
    const { slides } = buildWrapped({ year: 2026, login: 'kiwi', card, journey: journey([stop('A', '2026-02-01T00:00:00Z', [100]), stop('Exam', '2026-02-02T00:00:00Z', [100], { exam: true })]), corrector: null });
    expect(slides.at(-1)?.rows?.map((row) => row.label)).toEqual(['Level', 'Projects', 'Cohort rank', 'Exams']);
  });
});

describe('logtimeYear', () => {
  const daily = { '2025-12-31': 9, '2026-03-02': 4, '2026-03-03': 11.5, '2026-03-04': .1, '2026-03-05': 2, '2026-03-06': 3, '2026-03-07': 1, '2026-06-01': 6 };
  it('sums only that year and finds the longest run of days', () => {
    const time = logtimeYear(daily, 2026)!;
    expect(time.total).toBeCloseTo(27.6);
    expect(time.activeDays).toBe(6);
    // March 4 has 6 minutes, under the 15 a streak needs, so the run breaks there.
    expect(time.streak).toEqual({ days: 3, from: '2026-03-05', to: '2026-03-07' });
    expect(time.best).toEqual({ date: '2026-03-03', hours: 11.5 });
    expect(time.weekday).toEqual({ day: 'Tuesday', hours: 11.5 });
    expect(time.month).toEqual({ name: 'March', hours: expect.closeTo(21.6) });
  });
  it('is null without real time on campus', () => {
    expect(logtimeYear(null, 2026)).toBeNull();
    expect(logtimeYear({ '2026-01-01': .5 }, 2026)).toBeNull();
  });
  it('gives every logtime stat its own page', () => {
    const hours = Array(24).fill(0); hours[22] = 30; hours[10] = 12;
    const { slides } = buildWrapped({ year: 2026, login: 'kiwi', card, journey: null, corrector: null, daily, habits: { hours, seat: { host: 'e2r5p3', hours: 40 } } });
    expect(slides.map((s) => s.id)).toEqual(['intro', 'projects', 'logtime', 'streak', 'longest-day', 'weekday', 'top-month', 'hour', 'seat', 'level', 'rank', 'summary']);
    expect(slides.find((s) => s.id === 'logtime')).toMatchObject({ big: '27h36', caption: 'Across 6 days on campus.' });
    expect(slides.find((s) => s.id === 'longest-day')).toMatchObject({ big: '11h30', title: 'on March 3' });
    expect(slides.find((s) => s.id === 'weekday')).toMatchObject({ big: 'Tuesday' });
    expect(slides.find((s) => s.id === 'hour')).toMatchObject({ big: '22:00', title: 'Evening coder. Best ideas after sunset.' });
    expect(slides.find((s) => s.id === 'seat')).toMatchObject({ big: 'e2r5p3', caption: '40h00 there in the last 90 days.' });
    expect(slides.find((s) => s.id === 'streak')).toMatchObject({ big: '3 days', caption: 'From March 5 to March 7. Unstoppable.' });
    expect(slides.at(-1)?.rows?.map((row) => row.label)).toEqual(['Level', 'Projects', 'Logtime', 'Longest streak', 'Cohort rank']);
  });
});

describe('favouriteHour', () => {
  it('picks the busiest hour and names the habit', () => {
    const hours = Array(24).fill(0); hours[2] = 5;
    expect(favouriteHour(hours)).toMatchObject({ hour: 2, label: '02:00', mood: 'Night owl. The clusters are all yours.' });
    expect(favouriteHour(Array(24).fill(0))).toBeNull();
  });
});

describe('story text', () => {
  const measure = (text: string) => text.length * 10;
  it('wraps words to the width and cuts the last line', () => {
    expect(wrapLines(measure, 'one two three four', 90)).toEqual(['one two', 'three', 'four']);
    expect(wrapLines(measure, 'aa bb cc dd ee ff', 50, 2)).toEqual(['aa bb', 'cc d…']);
  });
  it('adds an ellipsis only when needed', () => {
    expect(fit(measure, 'short', 100)).toBe('short');
    expect(fit(measure, 'a much longer label', 60)).toBe('a muc…');
  });
});

describe('countUp', () => {
  it('counts the number and keeps its prefix, suffix and decimals', () => {
    expect(countUp('959h', 0)).toBe('0h');
    expect(countUp('#12', 1)).toBe('#12');
    expect(countUp('7.42', .5)).toBe('6.49');
    expect(countUp('17 days', .5)).toBe('15 days');
  });
  it('leaves words alone', () => {
    expect(countUp('March', 0)).toBe('March');
    expect(countUp('demo-student', 0)).toBe('demo-student');
  });
});

describe('drawLogo', () => {
  it('draws the four blocky digits inside the logo box', () => {
    const rects: number[][] = [];
    drawLogo({ fillStyle: '', fillRect: (...box: number[]) => { rects.push(box); } }, 10, 20, 2, '#fff');
    expect(rects).toHaveLength(15);
    expect(Math.min(...rects.map(([x]) => x))).toBe(10);
    expect(Math.max(...rects.map(([x, , w]) => x + w))).toBe(10 + LOGO_UNITS * 2);
    expect(Math.max(...rects.map(([, y, , h]) => y + h))).toBe(20 + 8 * 2);
  });
});

describe('people', () => {
  const me = { id: 1, login: 'kiwi' }, ali = { id: 2, login: 'ali' }, sara = { id: 3, login: 'sara' }, ghost = { id: 4, login: 'ghost' };
  const stops = [
    stop('Libft', '2026-02-01T00:00:00Z', [100], { mates: [me] }),
    stop('push_swap', '2026-03-01T00:00:00Z', [100], { mates: [me, ali] }),
    stop('minishell', '2026-05-01T00:00:00Z', [100], { mates: [me, ali] }),
    stop('cub3d', '2026-08-01T00:00:00Z', [100], { mates: [me, sara] }),
    stop('so_long', '2025-08-01T00:00:00Z', [100], { mates: [me, sara] }),
    stop('fdf', '2026-09-01T00:00:00Z', [], { mates: [], passed: false, pending: true }),
  ];
  const person = (id: number) => id === ghost.id ? null : { id, login: [me, ali, sara].find((p) => p.id === id)?.login ?? `u${id}`, photo: `/api/photos/${id}` };

  it('finds the teammate of the most projects passed that year', () => {
    expect(bestTeammate(journey(stops), 2026, 'kiwi')).toEqual({ id: 2, login: 'ali', projects: 2 });
    expect(bestTeammate(journey(stops.slice(0, 1)), 2026, 'kiwi')).toBeNull();
  });

  it('names only people the leaderboard shows, with their photo', () => {
    const { slides } = buildWrapped({ year: 2026, login: 'kiwi', card: null, journey: journey(stops), corrector: null, person, photo: '/api/photos/1', defenses: 31,
      neighbours: [{ ...ghost, photo: null, hours: 90 }, { ...sara, photo: null, hours: 60 }, { ...ali, photo: null, hours: 12.5 }] });
    expect(slides.find((s) => s.id === 'teammate')).toMatchObject({ big: 'ali', face: '/api/photos/2', title: '2 projects validated together' });
    expect(slides.find((s) => s.id === 'neighbours')).toMatchObject({ big: 'sara', face: '/api/photos/3', rows: [{ label: '#2 ali', value: '12h30' }] });
    expect(slides.find((s) => s.id === 'defenses')).toMatchObject({ big: '31', title: 'times your work was evaluated in 2026' });
    expect(slides.at(-1)).toMatchObject({ face: '/api/photos/1' });
    expect(JSON.stringify(slides)).not.toContain('ghost');
  });

  it('names nobody without the rankings', () => {
    const { slides } = buildWrapped({ year: 2026, login: 'kiwi', card: null, journey: journey(stops), corrector: null, neighbours: [{ ...sara, photo: null, hours: 60 }] });
    expect(slides.some((s) => s.id === 'teammate' || s.id === 'neighbours')).toBe(false);
  });
});
