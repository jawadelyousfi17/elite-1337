'use client';

import { useState, type CSSProperties } from 'react';
import type { AcademicAttributes } from '@/lib/academic';
import type { CoalitionStanding } from '@/lib/coalitions';
import { CoalitionMark } from './coalition-marks';

type Attributes = AcademicAttributes & { coalitions?: CoalitionStanding[]; coalitionKnown?: boolean };

/** Official coalition art may be unavailable at the CDN; the existing local mark keeps its place. */
function CoalitionLogo({ coalition }: { coalition: CoalitionStanding }) {
  const [failed, setFailed] = useState(false);
  return <i className="pl-coalition-logo" style={{ '--pl-coalition-color': coalition.color ?? undefined } as CSSProperties} aria-hidden="true">
    {coalition.imageUrl && !failed ? <img src={coalition.imageUrl} alt="" width={18} height={18} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)}/> : <CoalitionMark name={coalition.name}/>}
  </i>;
}

/** Compact independent attributes fit beneath a login without crowding the existing badges. */
export function StudentAttributes({ student }: { student: Attributes }) {
  const cc = student.commonCore ?? 'unknown';
  if (cc === 'unknown' && !student.coalitions?.length) return null;
  const completion = { completed: 'CC completed', 'in-progress': 'CC in progress', unknown: 'CC unknown' };
  const full = { completed: 'Common Core completed', 'in-progress': 'Common Core in progress', unknown: 'Common Core data unavailable' };
  return <span className="pl-attributes" aria-label="Academic attributes">
    {cc !== 'unknown' && <span className="pl-attribute" title={full[cc]}>{completion[cc]}</span>}
    {student.coalitions?.map((coalition) => <span key={coalition.id} className="pl-attribute pl-coalition" title={coalition.name}><CoalitionLogo key={`${coalition.id}:${coalition.imageUrl}`} coalition={coalition}/><span>{coalition.name}</span></span>)}
  </span>;
}

/** Student status stands apart from curriculum progress and stays beside the rank. */
export function AcademicStatusBadge({ status }: { status: AcademicAttributes['academicStatus'] }) {
  if (!status || status === 'unknown') return null;
  return <span className={`pl-academic-status is-${status}`} title="Student status reported by 42">{status === 'cadet' ? 'Cadet' : 'Transcender'}</span>;
}
