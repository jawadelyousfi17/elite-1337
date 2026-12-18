import type { OnlineUser } from './online-users';

type Profile = { id: number; displayName: string | null; photo?: string | null; anonymous?: boolean };

/** Older sessions can reuse shared student profiles without asking each student to sign in again. */
export function fillOnlineProfiles(users: OnlineUser[], profiles: Profile[]): OnlineUser[] {
  const byId = new Map(profiles.filter((profile) => !profile.anonymous).map((profile) => [String(profile.id), profile]));
  return users.map((user) => {
    const profile = byId.get(user.id);
    if (!profile) return user;
    return {
      ...user,
      name: !user.name || user.name === user.login ? profile.displayName || user.name : user.name,
      photo: user.photo || profile.photo || null,
    };
  });
}
