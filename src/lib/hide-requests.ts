import { after } from 'next/server';
import { sql } from './db';
import { hideRequestSchema, type HideRequestResult } from './hide-request-rules';
import { removeStudent } from './user-controls';

/** A student asking to be removed from the app: applied at once (anonymous and blocked), stored and sent to Discord. */

let ready: Promise<unknown> | undefined;
/** Created on first use (see neon/hide-requests.sql). */
function ensureTable() {
  ready ??= sql()`
    create table if not exists hide_requests (
      user_id bigint primary key,
      login text not null,
      reason text not null,
      status text not null default 'pending',
      requested_at timestamptz not null default now()
    )`.catch((error) => { ready = undefined; throw error; });
  return ready;
}

/** One request per student; the student is hidden and blocked right away. If that write fails the request stays pending for an admin. */
export async function saveHideRequest(userId: number, login: string, input: unknown): Promise<HideRequestResult> {
  const parsed = hideRequestSchema.safeParse(input);
  if (!parsed.success) return 'invalid';
  if (!process.env.DATABASE_URL) return 'unavailable';
  const { reason } = parsed.data;
  try {
    await ensureTable();
    const rows = await sql()`
      insert into hide_requests (user_id, login, reason) values (${userId}, ${login}, ${reason})
      on conflict (user_id) do update set reason = excluded.reason, login = excluded.login, status = 'pending', requested_at = now()
      where hide_requests.requested_at < now() - interval '1 hour'
      returning user_id`;
    if (!rows.length) return 'limited';
    const removed = await removeStudent(login, 'self-request');
    // Best effort: the student is already removed, so a failed status update must not report an error to them.
    if (removed) await sql()`update hide_requests set status = 'done' where user_id = ${userId}`.catch(() => undefined);
    after(() => notifyHideRequest(login, reason, removed));
    return 'sent';
  } catch (error) {
    console.error('Hide request unavailable:', error instanceof Error ? error.name : 'unknown');
    return 'unavailable';
  }
}

export type HideRequest = { login: string; reason: string; requestedAt: string };

/** Pending requests by lowercase login, for the User access page; empty when the database is missing or failing. */
export async function pendingHideRequests(): Promise<Map<string, HideRequest>> {
  if (!process.env.DATABASE_URL) return new Map();
  try {
    await ensureTable();
    const rows = await sql()`select login, reason, requested_at from hide_requests where status = 'pending' order by requested_at desc`;
    return new Map(rows.map((row) => [String(row.login).toLowerCase(), { login: String(row.login).toLowerCase(), reason: String(row.reason), requestedAt: new Date(row.requested_at).toISOString() }]));
  } catch (error) {
    console.error('Hide requests unavailable:', error instanceof Error ? error.name : 'unknown');
    return new Map();
  }
}

/** Closes a student's request once an admin has made them anonymous; best effort, the anonymous setting is what counts. */
export async function markHideRequestDone(login: string) {
  if (!process.env.DATABASE_URL) return;
  try {
    await ensureTable();
    await sql()`update hide_requests set status = 'done' where lower(login) = ${login.toLowerCase()} and status = 'pending'`;
  } catch (error) {
    console.error('Hide requests unavailable:', error instanceof Error ? error.name : 'unknown');
  }
}

/** Discord webhook body; mentions are disabled so a reason cannot ping anyone. */
export function hideRequestPayload(login: string, reason: string, removed = false) {
  const apply = removed ? 'Already applied: the student is anonymous and blocked. To undo, open Admin → User access and turn off Anonymous, then allow access.' : 'Automatic removal failed. Open Admin → User access, add the login, then enable Anonymous.';
  return {
    username: 'Elite 1337 Requests',
    allowed_mentions: { parse: [] },
    embeds: [{
      title: '🗑️ Profile removal request',
      description: reason,
      color: 0xedc5f9,
      fields: [{ name: removed ? 'Status' : 'To apply', value: apply, inline: false }, { name: 'Student', value: `[${login}](https://profile.intra.42.fr/users/${encodeURIComponent(login)})`, inline: true }],
      timestamp: new Date().toISOString(),
    }],
  };
}

/** Best effort: a missing webhook or a Discord outage never fails the request, which is already saved. */
async function notifyHideRequest(login: string, reason: string, removed: boolean) {
  const url = process.env.DISCORD_FEEDBACK_WEBHOOK_URL;
  if (!url) return;
  try {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(hideRequestPayload(login, reason, removed)), signal: AbortSignal.timeout(5000) });
    if (!response.ok) console.error('Discord hide request notification failed:', response.status);
  } catch (error) {
    console.error('Discord hide request notification failed:', error instanceof Error ? error.name : 'unknown');
  }
}
