import { describe, expect, it } from 'vitest';
import { fillOnlineProfiles } from './online-user-profiles';

const user = { id: '900000001', login: 'test', name: 'test', photo: null, path: '/stats', seenAt: '2026-12-18T12:00:00Z' };
const profile = { id: 900000001, displayName: 'Test Student', photo: '/users/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/small_test.jpg' };
describe('online profile fallback', () => {
  it('fills old sessions by student id without changing activity or mutating the source', () => {
    expect(fillOnlineProfiles([user], [profile])).toEqual([{ ...user, name: 'Test Student', photo: profile.photo }]);
    expect(user.photo).toBeNull();
    expect(user.name).toBe('test');
  });
  it('preserves newer session details', () => {
    const current = { ...user, name: 'New Name', photo: '/users/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/new.jpg' };
    expect(fillOnlineProfiles([current], [profile])).toEqual([current]);
  });
  it('fills name and photo independently', () => {
    expect(fillOnlineProfiles([{ ...user, name: 'New Name' }], [profile])[0]).toMatchObject({ name: 'New Name', photo: profile.photo });
    expect(fillOnlineProfiles([{ ...user, name: null, photo: 'existing' }], [profile])[0]).toMatchObject({ name: profile.displayName, photo: 'existing' });
  });
  it('keeps safe fallbacks when a profile is absent, anonymous or has no photo', () => {
    expect(fillOnlineProfiles([user], [])).toEqual([user]);
    expect(fillOnlineProfiles([user], [{ ...profile, anonymous: true }])).toEqual([user]);
    expect(fillOnlineProfiles([user], [{ ...profile, id: 900000002 }])).toEqual([user]);
    expect(fillOnlineProfiles([user], [{ ...profile, photo: null }])[0].photo).toBeNull();
  });
});
