import { demoDataset, DEMO_USER, isDemo } from './demo';
import { z } from 'zod';
import { sql } from './db';
import { badgeAssignmentSchema, badgeRemovalSchema, type CustomBadge } from './custom-badge-rules';
import { withTimeout } from './timeout';

const badgeRow = badgeAssignmentSchema.extend({ badge_key: z.string(), assigned_by: z.string() });
type BadgeRow = z.infer<typeof badgeRow>;

// Demo edits stay in this server process and never reach student records.
let samples: BadgeRow[] | undefined;
/** Supplies fictional rows for the admin preview during a database outage. */
export function demoBadges() {
  const presets: CustomBadge[] = [
    { label: 'Community Helper', icon: 'heart', color: '#e7aaa0' },
    { label: 'Gold Mentor', icon: 'trophy', color: '#edcf91' },
    { label: 'Campus Guardian', icon: 'shield', color: '#12634f' },
    { label: 'Rising Star', icon: 'star', color: '#c4abed' },
  ];
  return samples ??= demoDataset().students.slice(0, presets.length).map(({ login }, index) => ({
    ...presets[index], login, badge_key: presets[index].label.toLowerCase(), assigned_by: DEMO_USER.login,
  }));
}

let ready: Promise<unknown> | undefined;
async function ensureTable() {
  ready ??= sql()`
    create table if not exists custom_badges (
      login text not null,
      badge_key text not null,
      label text not null,
      icon text not null,
      color text not null,
      assigned_by text not null,
      primary key (login, badge_key)
    )`.catch((error) => { ready = undefined; throw error; });
  return ready;
}

async function loadBadges(logins?: string[]): Promise<BadgeRow[] | null> {
  if (isDemo()) return demoBadges().filter(row => !logins || logins.includes(row.login));
  if (!process.env.DATABASE_URL) return null;
  try {
    await ensureTable();
    const rows = logins
      ? await sql()`select login, badge_key, label, icon, color, assigned_by from custom_badges where login = any(${logins}::text[]) order by login, badge_key`
      : await sql()`select login, badge_key, label, icon, color, assigned_by from custom_badges order by login, badge_key`;
    return z.array(badgeRow).parse(rows);
  } catch (error) {
    console.error('Custom badges unavailable:', error instanceof Error ? error.name : 'unknown');
    return null;
  }
}

/** Gives admins the assignment list and distinguishes an outage from an empty list. */
export function listCustomBadges() {
  return withTimeout(loadBadges(), 3000, null);
}

/** Loads badge display data for the visible students in one optional query. */
export async function customBadgesFor(logins: string[]): Promise<ReadonlyMap<string, CustomBadge[]>> {
  const badges = new Map<string, CustomBadge[]>();
  if (!logins.length) return badges;
  const rows = await withTimeout(loadBadges([...new Set(logins.map((login) => login.toLowerCase()))]), 900, null);
  for (const { login, label, icon, color } of rows ?? []) {
    const existing = badges.get(login);
    if (existing) existing.push({ label, icon, color });
    else badges.set(login, [{ label, icon, color }]);
  }
  return badges;
}

/** Saves one badge per name and student, including when an admin changes its appearance. */
export async function assignCustomBadge({ login, label, icon, color }: z.infer<typeof badgeAssignmentSchema>, actor: string) {
  if (isDemo()) {
    const rows = demoBadges();
    const badge_key = label.toLowerCase();
    const existing = rows.find(row => row.login === login && row.badge_key === badge_key);
    const badge = { login, badge_key, label, icon, color, assigned_by: actor };
    if (existing) Object.assign(existing, badge);
    else rows.push(badge);
    return true;
  }
  if (!process.env.DATABASE_URL) return false;
  try {
    await ensureTable();
    await sql()`
      insert into custom_badges (login, badge_key, label, icon, color, assigned_by)
      values (${login}, ${label.toLowerCase()}, ${label}, ${icon}, ${color}, ${actor})
      on conflict (login, badge_key) do update set
        label = excluded.label, icon = excluded.icon, color = excluded.color, assigned_by = excluded.assigned_by`;
    return true;
  } catch (error) {
    console.error('Custom badge assignment failed:', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}

/** Revokes a single assignment while preserving the student's other badges. */
export async function revokeCustomBadge({ login, badgeKey }: z.infer<typeof badgeRemovalSchema>) {
  if (isDemo()) {
    samples = demoBadges().filter(row => row.login !== login || row.badge_key !== badgeKey);
    return true;
  }
  if (!process.env.DATABASE_URL) return false;
  try {
    await ensureTable();
    await sql()`delete from custom_badges where login = ${login} and badge_key = ${badgeKey}`;
    return true;
  } catch (error) {
    console.error('Custom badge removal failed:', error instanceof Error ? error.name : 'unknown');
    return false;
  }
}
