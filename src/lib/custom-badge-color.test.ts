import { expect, it } from 'vitest';
import { badgeTextColor, DEFAULT_BADGE_COLOR } from './custom-badge-color';

it('picks readable text on light, dark and middle-gray badges', () => {
  expect(badgeTextColor(DEFAULT_BADGE_COLOR)).toBe('#000');
  expect(badgeTextColor('#1e064b')).toBe('#fff');
  expect(badgeTextColor('#757575')).toBe('#fff');
  expect(badgeTextColor('#767676')).toBe('#000');
});
