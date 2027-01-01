import { FeedbackList } from './feedback-list';
import { isDemo } from '@/lib/demo';
import { PreviewBar, sampleFeedback, type PreviewParams } from '../preview';
import { notFound } from 'next/navigation';
import { requireStudent } from '@/lib/guard';
import { FEEDBACK_KINDS, isFeedbackKind, listFeedback } from '@/lib/feedback';
import { isAccessAdmin } from '@/lib/user-controls';
import { AdminTabs } from '../admin-tabs';

export const metadata = { title: 'Feedback', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Reports from the feedback dialog, readable only by the logins in ADMIN_LOGINS; everyone else gets a 404. */
export default async function FeedbackAdminPage({ searchParams }: { searchParams: Promise<PreviewParams & { kind?: string }> }) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const preview = isDemo() || (await searchParams).preview === '1';
  const { kind: requested } = await searchParams;
  const kind = isFeedbackKind(requested) ? requested : null;
  const live = preview ? null : await listFeedback();
  const sample = live === null;
  const entries = live ?? sampleFeedback();
  return <div className="shell ad-layout">
    <AdminTabs preview={preview} current="/admin/feedback"/>
    <main className="of fa">
      <PreviewBar sample={sample} path="/admin/feedback"/>
      <FeedbackList entries={entries} sample={sample} kind={kind} kinds={FEEDBACK_KINDS} now={Date.now()}/>
      </main>
  </div>;
}
