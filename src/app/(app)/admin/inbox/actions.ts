'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { broadcastSchema, broadcastInboxMessage, messageSchema, sendInboxMessage } from '@/lib/inbox';
import { directoryStudents } from '../directory';

/** Rechecks both the admin and the destination at submit time. */
export async function deliverMessage(_: string, form: FormData) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const audience = form.get('audience');
  if (audience === 'all') {
    const broadcast = broadcastSchema.safeParse({ body: form.get('body'), confirmation: form.get('confirmation') });
    if (!broadcast.success) return 'Review the announcement before sending it to all users.';
    const saved = await broadcastInboxMessage({ id: user.id, login: user.login }, broadcast.data.body);
    if (!saved) return 'Announcement could not be sent. Try again.';
    revalidatePath('/admin/inbox');
    return 'sent';
  }
  if (audience !== 'student') return 'Choose a recipient.';
  const input = messageSchema.safeParse({ login: form.get('login'), body: form.get('body') });
  if (!input.success) return 'Enter a valid login and a message of up to 2,000 characters.';
  const students = await directoryStudents();
  if (!students.length) return 'Student search is unavailable. Please try again.';
  const student = students.find(item => item.login.toLowerCase() === input.data.login);
  if (!student) return 'Choose a student from the search results.';
  const saved = await sendInboxMessage({ id: user.id, login: user.login }, { id: String(student.id), login: student.login }, input.data.body);
  if (!saved) return 'Message could not be sent. Please try again.';
  revalidatePath('/admin/inbox');
  return 'sent';
}
