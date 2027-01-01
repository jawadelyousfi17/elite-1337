import { expect, it } from 'vitest';
import { onlineCampuses } from './online-campuses';

it('ranks known campuses and keeps ambiguous or missing profiles out of the lead', () => {
  const users = Array.from({ length: 8 }, (_, i) => ({ id: String(i), login: 'sample' + i, photo: null, name: null, path: '/', seenAt: '' }));
  const profiles = [[2], [1], [2], [1, 2], [1]].map((campusIds, id) => ({ id, campusIds, anonymous: id === 4 }));
  const groups = onlineCampuses(users, profiles, [{ id: 2, name: 'Rabat' }]);
  expect(groups.map(group => [group.name, group.students.length])).toEqual([['Rabat', 2], ['Campus 1', 1], ['Campus unknown', 4], ['Multiple campuses', 1]]);
  expect(onlineCampuses(users, [], []).some(group => group.ranked)).toBe(false);
});
