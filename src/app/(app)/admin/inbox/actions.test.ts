import { beforeEach, expect, it, vi } from 'vitest';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { broadcastInboxMessage, sendInboxMessage } from '@/lib/inbox';
import { directoryStudents } from '../directory';
import { deliverMessage } from './actions';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('404'); } }));
vi.mock('@/lib/guard', () => ({ requireStudent: vi.fn() }));
vi.mock('@/lib/user-controls', () => ({ isAccessAdmin: vi.fn() }));
vi.mock('../directory', () => ({ directoryStudents: vi.fn() }));
vi.mock('@/lib/inbox', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/inbox')>(), broadcastInboxMessage: vi.fn(), sendInboxMessage: vi.fn(),
}));

const account = { id: '900000091', login: 'demo-sender' };
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireStudent).mockResolvedValue(account);
  vi.mocked(isAccessAdmin).mockResolvedValue(true);
});

function announcement() {
  const form = new FormData();
  form.set('audience', 'all');
  form.set('body', 'Campus update');
  form.set('confirmation', 'all-users');
  return form;
}

it('rejects a non-admin before sending to anyone', async () => {
  vi.mocked(isAccessAdmin).mockResolvedValue(false);
  await expect(deliverMessage('', announcement())).rejects.toThrow('404');
  expect(broadcastInboxMessage).not.toHaveBeenCalled();
  expect(sendInboxMessage).not.toHaveBeenCalled();
});

it('requires review and derives the sender from the session even for a broadcast', async () => {
  const form = announcement();
  form.delete('confirmation');
  await deliverMessage('', form);
  expect(broadcastInboxMessage).not.toHaveBeenCalled();
  form.set('confirmation', 'all-users');
  form.set('sender', 'someone-else');
  vi.mocked(broadcastInboxMessage).mockResolvedValue(true);
  expect(await deliverMessage('', form)).toBe('sent');
  expect(broadcastInboxMessage).toHaveBeenCalledWith(account, 'Campus update');
  expect(directoryStudents).not.toHaveBeenCalled();
  expect(sendInboxMessage).not.toHaveBeenCalled();
});

it('rejects a direct message to a login missing from the directory', async () => {
  vi.mocked(directoryStudents).mockResolvedValue([{ id: 900000095, login: 'fictional-student' }] as Awaited<ReturnType<typeof directoryStudents>>);
  const form = announcement();
  form.set('audience', 'student');
  form.set('login', 'missing');
  await deliverMessage('', form);
  expect(sendInboxMessage).not.toHaveBeenCalled();
  expect(broadcastInboxMessage).not.toHaveBeenCalled();
});
