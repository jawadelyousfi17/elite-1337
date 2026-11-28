import { describe, expect, it } from 'vitest';
import { SHORTCUTS, matchShortcuts } from './command-search';

describe('command center shortcuts', () => {
  it('shows every shortcut for an empty query and finds pages by their words', () => {
    expect(matchShortcuts('')).toHaveLength(SHORTCUTS.length);
    expect(matchShortcuts('waiting').map((item) => item.id)).toContain('waiting');
    expect(matchShortcuts('locked').map((item) => item.href)).toContain('/corrections?tab=locked');
  });
});
