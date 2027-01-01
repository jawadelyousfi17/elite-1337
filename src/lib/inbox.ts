import { z } from 'zod';
import { sql } from './db';
import { DEMO_USER, isDemo } from './demo';

const bodySchema = z.string().trim().min(1).max(2000);
export const messageSchema = z.object({
  login: z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{2,40}$/),
  body: bodySchema,
});
export const broadcastSchema = z.object({ body: bodySchema, confirmation: z.literal('all-users') });
// The wildcard is outside the numeric student ID and login namespaces.
const everyone = { id: '*', login: '*' };
export type InboxMessage = { id: string; sender: string; recipient: string; body: string; sent: string; read: boolean };
type Account = { id: string; login: string };
type Stored = InboxMessage & { senderId: string; recipientId: string };
const pageSize = 20;
const demoReads = globalThis as typeof globalThis & { inboxReads?: Set<string> };
const receipts = () => demoReads.inboxReads ??= new Set<string>();
let ready: Promise<unknown> | undefined;

async function ensureInbox() {
  if (!process.env.DATABASE_URL) return false;
  ready ??= sql().transaction([
    sql()`create table if not exists inbox_messages (
      id bigint generated always as identity primary key,
      recipient_id text not null, recipient_login text not null,
      sender_id text not null, sender_login text not null,
      body text not null check (char_length(body) between 1 and 2000),
      sent_at timestamptz not null default now(), read_at timestamptz
    )`,
    sql()`create index if not exists inbox_recipient on inbox_messages (recipient_id, id desc)`,
    sql()`create index if not exists inbox_sender on inbox_messages (sender_id, id desc)`,
    sql()`create table if not exists inbox_broadcast_reads (
      message_id bigint not null references inbox_messages(id) on delete cascade,
      student_id text not null, read_at timestamptz not null default now(),
      primary key (message_id, student_id)
    )`,
  ]).catch(error => { ready = undefined; throw error; });
  await ready;
  return true;
}

// Demo storage is shared by the demo routes in this process and isolated from Neon.
const demo = globalThis as typeof globalThis & { demoInbox?: Stored[] };
function samples() {
  return demo.demoInbox ??= [{
    id: '1', recipientId: DEMO_USER.id, recipient: DEMO_USER.login, senderId: '9000002', sender: 'campus-admin',
    body: 'Welcome! Your new community badge is ready. You can see it next to your login on the leaderboard.',
    sent: new Date().toISOString(), read: false,
  }];
}

/** Sends a private note to a verified student ID so login changes cannot transfer mail. */
export async function sendInboxMessage(sender: Account, recipient: Account, body: string) {
  try {
    if (isDemo()) {
      const rows = samples();
      rows.unshift({ id: String(Number(rows[0].id) + 1), senderId: sender.id, sender: sender.login,
        recipientId: recipient.id, recipient: recipient.login, body, sent: new Date().toISOString(), read: false });
      rows.length = Math.min(rows.length, 200);
      return true;
    }
    if (!await ensureInbox()) return false;
    await sql()`insert into inbox_messages (recipient_id, recipient_login, sender_id, sender_login, body)
      values (${recipient.id}, ${recipient.login}, ${sender.id}, ${sender.login}, ${body})`;
    return true;
  } catch { return false; }
}

/** One shared announcement reaches every signed-in student regardless of ranking coverage. */
export async function broadcastInboxMessage(sender: Account, body: string) {
  return sendInboxMessage(sender, everyone, body);
}

function visibleTo(row: Stored, userId: string) {
  return row.recipientId === everyone.id || row.recipientId === userId;
}

function alreadyRead(row: Stored, userId: string) {
  return row.recipientId === everyone.id ? receipts().has(userId + ':' + row.id) : row.read;
}

/** Keeps background count checks independent of message size. */
export async function inboxCount(userId: string) {
  try {
    if (isDemo()) return samples().filter(row => visibleTo(row, userId) && !alreadyRead(row, userId)).length;
    if (!await ensureInbox()) return 0;
    const [row] = await sql()`select count(*)::int as unread from inbox_messages m
      where (m.recipient_id = ${userId} and m.read_at is null)
        or (m.recipient_id = '*' and not exists (
          select 1 from inbox_broadcast_reads r where r.message_id = m.id and r.student_id = ${userId}
        ))`;
    return Number(row.unread);
  } catch { return null; }
}

/** Limits history to messages owned by the signed-in recipient or the sending admin. */
export async function inboxPage(userId: string, folder: 'inbox' | 'sent', before?: string) {
  try {
    if (isDemo()) {
      const rows = samples().filter(row => (folder === 'sent' ? row.senderId === userId : visibleTo(row, userId)) && (!before || BigInt(row.id) < BigInt(before)));
      return { more: rows.length > pageSize, messages: rows.slice(0, pageSize).map(row => ({
        id: row.id, sender: row.sender, recipient: row.recipient, body: row.body, sent: row.sent,
        read: folder === 'sent' ? row.read : alreadyRead(row, userId),
      })) };
    }
    if (!await ensureInbox()) return null;
    const rows = folder === 'sent'
      ? await sql()`select id::text as key, sender_login, recipient_login, body, sent_at, read_at from inbox_messages
          where sender_id = ${userId} and (${before ?? null}::bigint is null or id < ${before ?? null}::bigint)
          order by inbox_messages.id desc limit ${pageSize + 1}`
      : await sql()`select m.id::text as key, m.sender_login, m.recipient_login, m.body, m.sent_at, coalesce(m.read_at, r.read_at) as read_at
          from inbox_messages m left join inbox_broadcast_reads r on r.message_id = m.id and r.student_id = ${userId}
          where m.recipient_id in (${userId}, '*') and (${before ?? null}::bigint is null or m.id < ${before ?? null}::bigint)
          order by m.id desc limit ${pageSize + 1}`;
    return { more: rows.length > pageSize, messages: rows.slice(0, pageSize).map((row): InboxMessage => ({
      id: row.key, sender: row.sender_login, recipient: row.recipient_login, body: row.body,
      sent: new Date(row.sent_at).toISOString(), read: row.read_at !== null,
    })) };
  } catch { return null; }
}

/** Acknowledges one message only for its recipient, including when another tab already read it. */
export async function readInboxMessage(userId: string, id: string) {
  try {
    if (isDemo()) {
      const message = samples().find(row => row.id === id && visibleTo(row, userId));
      if (message?.recipientId === everyone.id) receipts().add(userId + ':' + id);
      else if (message) message.read = true;
      return !!message;
    }
    if (!await ensureInbox()) return false;
    const [row] = await sql()`with direct as (
      update inbox_messages set read_at = coalesce(read_at, now())
      where id = ${id} and recipient_id = ${userId} returning id
    ), announcement as (
      insert into inbox_broadcast_reads (message_id, student_id)
      select id, ${userId} from inbox_messages where id = ${id} and recipient_id = '*'
      on conflict do nothing
    )
    select exists(select 1 from direct) or exists(
      select 1 from inbox_messages where id = ${id} and recipient_id = '*'
    ) as acknowledged`;
    return row.acknowledged === true;
  } catch { return false; }
}
