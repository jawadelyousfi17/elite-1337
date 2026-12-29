/** Academic attributes stay independent: 42's grade names the student; its Common Core quest records completion. */
export type AcademicAttributes = { academicStatus?: 'cadet' | 'transcender' | 'unknown'; commonCore?: 'completed' | 'in-progress' | 'unknown' };
export type AcademicFilters = { status?: 'cadet' | 'transcender'; cc?: 'completed' | 'in-progress' };

/** Only explicit 42 grades establish a status; level, alumni and account activity cannot establish one. */
export function academicStatus(grade?: string | null): NonNullable<AcademicAttributes['academicStatus']> {
  const value = grade?.trim().toLowerCase();
  return value === 'cadet' || value === 'transcender' ? value : 'unknown';
}

/** Missing academic data never matches a known status or an unfinished curriculum. */
export function matchesAcademic(student: AcademicAttributes, filters: AcademicFilters) {
  return (!filters.status || (student.academicStatus ?? 'unknown') === filters.status)
    && (!filters.cc || (student.commonCore ?? 'unknown') === filters.cc);
}
