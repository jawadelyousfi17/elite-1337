import { matchesSearch } from './search';

/** Pages the command center can jump to. `icon` names an export of src/components/icons.tsx. */
export type Shortcut = { id: string; label: string; hint: string; href: string; icon: 'Trophy' | 'ChartNoAxesCombined' | 'Corrections' | 'Clock3' | 'Check' | 'X' | 'LockKeyhole' | 'Calculator' | 'UserRound' | 'Cohort'; tone: Tone; words: string };
/** Tile colour of an item: green for validated, yellow for waiting, red for failed… */
export type Tone = 'mint' | 'yellow' | 'red' | 'peach' | 'lilac' | 'sky' | 'lemon' | 'cyan';

export const SHORTCUTS: Shortcut[] = [
  { id: 'ranks', label: 'Rankings', hint: 'Leaderboard of your cohort', href: '/leaderboard', icon: 'Trophy', tone: 'lilac', words: 'ranks leaderboard top' },
  { id: 'stats', label: 'Stats', hint: 'Common Core stats', href: '/stats', icon: 'ChartNoAxesCombined', tone: 'sky', words: 'statistics charts' },
  { id: 'waiting', label: 'Waiting for correction', hint: 'Corrections · Waiting', href: '/corrections', icon: 'Clock3', tone: 'yellow', words: 'corrections evaluation pending queue' },
  { id: 'validated', label: 'Validated projects', hint: 'Corrections · Validated', href: '/corrections?tab=validated', icon: 'Check', tone: 'mint', words: 'corrections marks passed success' },
  { id: 'failed', label: 'Failed projects', hint: 'Corrections · Failed', href: '/corrections?tab=failed', icon: 'X', tone: 'red', words: 'corrections marks fail' },
  { id: 'locked', label: 'Locked teams', hint: 'Corrections · Locked', href: '/corrections?tab=locked', icon: 'LockKeyhole', tone: 'peach', words: 'corrections teams group' },
  { id: 'xp', label: 'XP calculator', hint: 'Level after your next projects', href: '/xp', icon: 'Calculator', tone: 'lemon', words: 'level experience calculate' },
  { id: 'piscines', label: 'Piscines', hint: 'Piscine rankings', href: '/piscines', icon: 'Cohort', tone: 'cyan', words: 'pool piscine pisciners' },
  { id: 'me', label: 'My race', hint: 'Your page', href: '/me', icon: 'UserRound', tone: 'lilac', words: 'me profile race myself' },
];

/** Shortcuts for a query; all of them when it is empty. */
export function matchShortcuts(q: string, limit = 4): Shortcut[] {
  if (!q.trim()) return SHORTCUTS;
  return SHORTCUTS.filter((item) => matchesSearch(q, [item.label, item.words])).slice(0, limit);
}
