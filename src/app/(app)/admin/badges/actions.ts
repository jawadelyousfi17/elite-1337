'use server';

import { notFound, redirect } from 'next/navigation';
import { assignCustomBadge, revokeCustomBadge } from '@/lib/custom-badges';
import { badgeAssignmentSchema, badgeRemovalSchema } from '@/lib/custom-badge-rules';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';

async function requireAdmin() {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  return user.login;
}

/** Records recognition only after rechecking the caller's admin access. */
export async function saveBadge(form: FormData) {
  const actor = await requireAdmin();
  const assignment = badgeAssignmentSchema.safeParse({
    login: form.get('login'), label: form.get('label'), icon: form.get('icon'), color: form.get('color'),
  });
  if (!assignment.success) redirect('/admin/badges?result=invalid');
  const saved = await assignCustomBadge(assignment.data, actor);
  redirect(`/admin/badges?result=${saved ? 'saved' : 'unavailable'}`);
}

/** Removes recognition only after rechecking the caller's admin access. */
export async function removeBadge(form: FormData) {
  await requireAdmin();
  const assignment = badgeRemovalSchema.safeParse({ login: form.get('login'), badgeKey: form.get('badgeKey') });
  if (!assignment.success) redirect('/admin/badges?result=invalid');
  const removed = await revokeCustomBadge(assignment.data);
  redirect(`/admin/badges?result=${removed ? 'removed' : 'unavailable'}`);
}
