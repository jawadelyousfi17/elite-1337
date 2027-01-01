import type { SiteStats } from './site-stats';
import { PERIOD_DAYS, type StatsPeriod } from './site-stats-core';

/** Populates every panel without writing synthetic visits to analytics. */
export function previewStats(period: StatsPeriod, now = new Date()): SiteStats {
  const hourly = period === 'today';
  const count = hourly ? 24 : PERIOD_DAYS[period];
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Casablanca' });
  const series = Array.from({ length: count }, (_, i) => {
    const day = new Date(now);
    day.setUTCDate(day.getUTCDate() - (count - 1 - i));
    const views = hourly ? [72, 55, 39, 27, 16, 22, 48, 92, 134, 171, 215, 194, 145, 216, 247, 302, 280, 220, 162, 188, 231, 197, 157, 121][i]
      : 2400 + (i * 1783 + 713) % 2100;
    const visitors = Math.round(views / (4 + i % 3));
    return { key: hourly ? String(i).padStart(2, '0') : date.format(day), views, visitors, students: Math.round(visitors * (.52 + i % 4 * .08)) };
  });
  const views = series.reduce((sum, point) => sum + point.views, 0);
  const students = { today: 286, '7d': 924, '30d': 1820 }[period];
  const visitors = Math.round(students * 1.62);
  const totals = { views, students, visitors, visits: Math.round(views / 3.8), studentVisits: Math.round(views / 5.2) };
  const scale = PERIOD_DAYS[period];
  return {
    hourly, series, totals, online: 38,
    previous: { ...totals, views: Math.round(views * .82), visitors: Math.round(visitors * .91) },
    pages: ['/', '/students/:id', '/me', '/xp', '/corrections'].map((path, i) => ({
      path, views: Math.round(views * [.34, .24, .18, .12, .08][i]), visitors: Math.round(visitors * (.87 - i * .15)),
    })),
    promos: ['robotics', 'cp0-ctf'].map((promo, i) => {
      const n = scale * (2 - i);
      return { promo, clicks: 42 * n, signin: 32 * n, returned: 28 * n, allowed: 23 * n, denied: 4 * n, error: n, students: 19 * n };
    }),
  };
}
