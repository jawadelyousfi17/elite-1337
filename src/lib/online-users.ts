import { sql } from './db';

let ready: Promise<unknown> | undefined;
function ensureTable() {
  ready ??= sql()`create table if not exists online_users (
    user_id text primary key, login text not null, name text, photo text,
    path text not null, seen_at timestamptz not null default now()
  )`.catch((error) => { ready = undefined; throw error; });
  return ready;
}

/** Keeps only a student's latest page, with writes limited to one every 15 seconds. */
export async function recordOnline(user: { id: string; login: string; name?: string | null; presencePhoto?: string | null }, path: string) {
  if (!process.env.DATABASE_URL) return;
  try {
    await ensureTable();
    await sql()`insert into online_users (user_id, login, name, photo, path)
      values (${user.id}, ${user.login}, ${user.name ?? null}, ${user.presencePhoto ?? null}, ${path})
      on conflict (user_id) do update set login = excluded.login, name = excluded.name,
        photo = excluded.photo, path = excluded.path, seen_at = now()
      where online_users.seen_at < now() - interval '15 seconds'`;
    if (Math.random() < .02) await sql()`delete from online_users where seen_at < now() - interval '2 minutes'`;
  } catch { /* Presence is optional, including during a database outage. */ }
}

export type OnlineUser = { id: string; login: string; name: string | null; photo: string | null; path: string; seenAt: string };

/** Only recent heartbeats belong in the admin's online list; null means unavailable. */
export async function onlineUsers(): Promise<OnlineUser[] | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    await ensureTable();
    const rows = await sql()`select user_id, login, name, photo, path, seen_at from online_users
      where seen_at > now() - interval '2 minutes' order by seen_at desc limit 300`;
    return rows.map((row) => ({ id: String(row.user_id), login: String(row.login), name: row.name == null ? null : String(row.name), photo: row.photo == null ? null : String(row.photo), path: String(row.path), seenAt: new Date(row.seen_at).toISOString() }));
  } catch { return null; }
}
