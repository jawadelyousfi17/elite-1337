'use server';

import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { deleteFeedback } from '@/lib/feedback';
import { isDemo } from '@/lib/demo';

/** Rechecks admin privileges before removing a report, even from an old tab. */
export async function removeFeedback(id: number) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const parsed = z.number().int().positive().safeParse(id);
  if (isDemo() || !parsed.success || !await deleteFeedback(parsed.data)) return false;
  revalidatePath('/admin/feedback');
  return true;
}
