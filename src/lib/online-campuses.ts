import type { OnlineUser } from './online-users';

type Profile = { id: number; campusIds: number[]; anonymous?: boolean };
type Campus = { id: number; name: string };

/** Counts each session once and avoids guessing a home campus for transfers. */
export function onlineCampuses(users: OnlineUser[], profiles: Profile[], campuses: Campus[]) {
  const byStudent = new Map(profiles.filter(profile => !profile.anonymous).map(profile => [String(profile.id), profile.campusIds]));
  const groups = new Map<string, OnlineUser[]>();
  for (const user of users) {
    const ids = byStudent.get(user.id) ?? [];
    const key = ids.length === 1 ? String(ids[0]) : ids.length ? 'multiple' : 'unknown';
    const group = groups.get(key) ?? [];
    group.push(user);
    groups.set(key, group);
  }
  return [...groups].map(([key, students]) => ({
    key, students, ranked: key !== 'unknown' && key !== 'multiple',
    name: key === 'unknown' ? 'Campus unknown' : key === 'multiple' ? 'Multiple campuses'
      : campuses.find(campus => campus.id === Number(key))?.name ?? `Campus ${key}`,
  })).sort((a, b) => Number(b.ranked) - Number(a.ranked) || b.students.length - a.students.length || a.name.localeCompare(b.name));
}
