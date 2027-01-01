'use server';

import { z } from 'zod';
import { requireStudent } from '@/lib/guard';
import { readInboxMessage } from '@/lib/inbox';

/** A client can select a message but can never supply its owner. */
export async function markInboxRead(id: string) {
  const student = await requireStudent();
  const key = z.string().regex(/^[1-9]\d{0,18}$/).safeParse(id);
  return key.success && readInboxMessage(student.id, key.data);
}
