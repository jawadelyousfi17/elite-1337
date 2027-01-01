import { isDemo } from '@/lib/demo';
import { PreviewBar, sampleStudents, type PreviewParams } from '../preview';
import { notFound } from 'next/navigation';
import { requireStudent } from '@/lib/guard';
import { isAccessAdmin } from '@/lib/user-controls';
import { ApplicantsBoard } from '@/components/applicants-board';
import { AdminTabs } from '../admin-tabs';

export const metadata = { title: 'Wedesign form', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/** Wedesign applications review: the admin imports the Tally CSV; statuses and roles stay in their own browser. */
export default async function FormAdminPage({ searchParams }: { searchParams: Promise<PreviewParams> }) {
  const user = await requireStudent();
  if (!await isAccessAdmin(user.login)) notFound();
  const preview = isDemo() || (await searchParams).preview === '1';
  return <div className="shell ad-layout">
    <AdminTabs preview={preview} current="/admin/form"/>
    <main className="of fa ap">
      <PreviewBar sample={preview} path="/admin/form"/>
      {preview && <p className="ad-hint">Try changing roles, notes or statuses. Preview edits reset when you leave.</p>}
      <ApplicantsBoard key={preview ? 'preview' : 'live'} sample={preview ? sampleStudents() : undefined}/>
      </main>
  </div>;
}
