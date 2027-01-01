import { intraPhotoUrl } from '@/lib/avatars/intra-photo';
import { loadRankingDataset } from '@/lib/dataset';
import { demoDataset } from '@/lib/demo';
import { withTimeout } from '@/lib/timeout';

/** Reuses the same eligible profiles for autocomplete and server-side recipient verification. */
export async function directoryStudents(sample = false) {
  const ranking = sample ? { status: 'ready' as const, data: demoDataset() }
    : await withTimeout(loadRankingDataset(), 1500, { status: 'unavailable' } as const);
  if (ranking.status !== 'ready') return [];
  return [...ranking.data.students, ...ranking.data.blackholed].filter(student => !student.anonymous);
}

/** Shares ranking photos across admin rows and suggestions without per-login requests. */
export async function adminDirectory(sample = false) {
  const directory = new Map<string, string | null>();
  for (const student of await directoryStudents(sample)) {
    directory.set(student.login, sample ? null : intraPhotoUrl(student.id, student.photo));
  }
  return directory;
}
