import { describe, expect, it } from 'vitest';
import { searchProjects, searchStudents } from './student-search';
import type { RankingDataset } from './dataset';

const student = (id: number, login: string, level: number, extra = {}) => ({ id, login, displayName: null, poolYear: null, poolMonth: null, commonCoreCohort: '2024', level, campusIds: [21], globalRank: id, campusRanks: {}, ...extra });
const dataset = { students: [student(1, 'amansour', 9), student(2, 'mansour', 5), student(3, 'zmansour', 12), student(4, 'mansourx', 3, { anonymous: true })], blackholed: [{ id: 5, login: 'mansourb', displayName: null, level: 2, campusIds: [21], commonCoreCohort: null, blackholedAt: '2026-01-01', photo: null }], acceptedUserIds: [], campuses: [], fetchedAt: '', complete: true } as unknown as RankingDataset;

describe('searchStudents', () => {
  it('puts the exact login first, then prefixes, active before blackholed, and never anonymous students', () => {
    expect(searchStudents(dataset, 'mansour').map((hit) => hit.login)).toEqual(['mansour', 'mansourb', 'zmansour', 'amansour']);
  });
  it('can leave the viewer out', () => {
    expect(searchStudents(dataset, 'mansour', { exclude: 2 }).map((hit) => hit.id)).not.toContain(2);
  });
});

describe('searchProjects', () => {
  it('groups rows by project and counts what is waiting', () => {
    const rows = [{ project: 'Libft', projectSlug: 'libft', waiting: true }, { project: 'Libft', projectSlug: 'libft', waiting: true }, { project: 'Libasm', projectSlug: 'libasm', waiting: false }, { project: 'Push_swap', projectSlug: 'push_swap', waiting: true }];
    expect(searchProjects(rows, 'lib')).toEqual([{ slug: 'libft', name: 'Libft', waiting: 2 }, { slug: 'libasm', name: 'Libasm', waiting: 0 }]);
  });
});
