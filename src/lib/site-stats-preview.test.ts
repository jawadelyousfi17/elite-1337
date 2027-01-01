import { expect, it } from 'vitest';
import { previewStats } from './site-stats-preview';

it.each(['today', '7d', '30d'] as const)('keeps %s sample traffic consistent with both charts', period => {
  const stats = previewStats(period, new Date('2026-03-02T12:00:00Z'));
  expect(stats.series).toHaveLength({ today: 24, '7d': 7, '30d': 30 }[period]);
  expect(stats.totals.views).toBe(stats.series.reduce((sum, point) => sum + point.views, 0));
  expect(stats.series.at(-1)?.key).toBe(period === 'today' ? '23' : '2026-03-02');
});
