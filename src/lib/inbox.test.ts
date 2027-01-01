import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { broadcastInboxMessage, broadcastSchema, inboxCount, inboxPage, messageSchema, readInboxMessage, sendInboxMessage } from './inbox';

const admin = { id: '900000081', login: 'sample-admin' };
const recipient = { id: '900000082', login: 'sample-user' };
const other = { id: '900000083', login: 'sample-other' };
beforeEach(() => {
  vi.stubEnv('IS_DEMO', '1');
  vi.stubEnv('DATABASE_URL', '');
});
afterEach(() => vi.unstubAllEnvs());

describe('private inbox', () => {
  it('accepts plain text, normalizes logins and rejects empty or oversized notes', () => {
    expect(messageSchema.parse({ login: ' Test-Login ', body: ' Hello! ' })).toEqual({ login: 'test-login', body: 'Hello!' });
    for (const body of ['   ', 'x'.repeat(2001)]) expect(messageSchema.safeParse({ login: 'sample', body }).success).toBe(false);
    expect(messageSchema.safeParse({ login: 'a,b', body: 'hello' }).success).toBe(false);
  });
  it('only permits the recipient to acknowledge a message and keeps the admin login', async () => {
    await sendInboxMessage(admin, recipient, 'Your badge is ready.');
    const page = await inboxPage(recipient.id, 'inbox');
    const message = page!.messages[0];
    expect(message).toMatchObject({ sender: admin.login, recipient: recipient.login, read: false });
    expect(await inboxPage(other.id, 'inbox')).toEqual({ messages: [], more: false });
    expect(await readInboxMessage(other.id, message.id)).toBe(false);
    expect(await inboxCount(recipient.id)).toBe(1);
    expect(await readInboxMessage(recipient.id, message.id)).toBe(true);
    expect(await readInboxMessage(recipient.id, message.id)).toBe(true);
    expect(await inboxCount(recipient.id)).toBe(0);
    expect((await inboxPage(admin.id, 'sent'))?.messages[0].read).toBe(true);
  });
  it('keeps counts across pages and uses an exclusive cursor', async () => {
    for (let i = 0; i < 101; i++) await sendInboxMessage(admin, other, 'Note ' + i);
    const page = await inboxPage(other.id, 'inbox');
    expect(page?.more).toBe(true);
    expect(await inboxCount(other.id)).toBe(101);
    expect(page?.messages).toHaveLength(20);
    const older = await inboxPage(other.id, 'inbox', page?.messages.at(-1)?.id);
    expect(older?.messages[0].body).toBe('Note 80');
  });
  it('does not claim delivery or expose demo messages without production storage', async () => {
    vi.stubEnv('IS_DEMO', '0');
    expect(await sendInboxMessage(admin, recipient, 'Hello')).toBe(false);
    expect(await inboxPage(recipient.id, 'inbox')).toBeNull();
    expect(await inboxCount(recipient.id)).toBe(0);
    expect(await readInboxMessage(recipient.id, '1')).toBe(false);
  });
});

it('requires an explicit broadcast confirmation and rejects wildcard direct recipients', () => {
  expect(messageSchema.safeParse({ login: '*', body: 'Hello' }).success).toBe(false);
  expect(broadcastSchema.safeParse({ body: 'Update' }).success).toBe(false);
  expect(broadcastSchema.safeParse({ body: '   ', confirmation: 'all-users' }).success).toBe(false);
});

it('shares an announcement but keeps read receipts independent across students', async () => {
  const poster = { id: '900000084', login: 'sample-staff' };
  const a = '900000085', b = '900000086';
  expect(await broadcastInboxMessage(poster, 'The new filters are live.')).toBe(true);
  const row = (await inboxPage(a, 'inbox'))!.messages[0];
  expect(row).toMatchObject({ sender: poster.login, recipient: '*', read: false });
  expect(await inboxCount(a)).toBe(1);
  expect(await readInboxMessage(a, row.id)).toBe(true);
  expect(await readInboxMessage(a, row.id)).toBe(true);
  expect(await inboxCount(a)).toBe(0);
  expect(await inboxCount(b)).toBe(1);
  expect((await inboxPage(b, 'inbox'))!.messages[0].read).toBe(false);
  expect((await inboxPage(poster.id, 'sent'))!.messages).toHaveLength(1);
});
