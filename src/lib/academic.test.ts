import { describe, expect, it } from 'vitest';
import { academicStatus, matchesAcademic } from './academic';

describe('authoritative academic attributes', () => {
  it.each([['Cadet', 'cadet'], ['Transcender', 'transcender'], ['  CADET ', 'cadet'], ['Alumni', 'unknown'], ['Learner', 'unknown'], [null, 'unknown'], [undefined, 'unknown']])('reads grade %s as %s without guessing from level', (grade, expected) => {
    expect(academicStatus(grade)).toBe(expected);
  });
  it('keeps grade and completion independent in combined filters', () => {
    expect(matchesAcademic({ academicStatus: 'cadet', commonCore: 'completed' }, { status: 'cadet', cc: 'completed' })).toBe(true);
    expect(matchesAcademic({ academicStatus: 'transcender', commonCore: 'unknown' }, { status: 'transcender', cc: 'completed' })).toBe(false);
    expect(matchesAcademic({}, { cc: 'in-progress' })).toBe(false);
    expect(matchesAcademic({}, {})).toBe(true);
  });
});
