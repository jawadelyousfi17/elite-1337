'use client';

import { useState } from 'react';
import { Avatar } from '@/components/avatar';
import { ArrowUpRight, ChevronLeft, ChevronRight, Search } from '@/components/icons';

type Campus = { key: string; name: string; count: number };
type Student = { login: string; name: string | null; campus: string; path: string; photo: string | null };
const PAGE_SIZE = 12;

/** Keeps the live roster scannable without resetting the admin's filters on every heartbeat. */
export function StudentList({ students, campuses, sample }: { students: Student[]; campuses: Campus[]; sample: boolean }) {
  const [selected, setSelected] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const term = query.trim().toLowerCase().replace(/^@/, '');
  const names = new Map(campuses.map(campus => [campus.key, campus.name]));
  const matches = students.filter(student => (!selected || student.campus === selected)
    && (!term || student.login.includes(term) || student.name?.toLowerCase().includes(term)));
  const last = Math.max(0, Math.ceil(matches.length / PAGE_SIZE) - 1);
  const current = Math.min(page, last);
  const start = current * PAGE_SIZE;
  if (!students.length) return <p className="fa-empty">No students online right now.</p>;
  return <section className="on-roster" aria-label="Online students">
    <div className="on-tools">
      <label><Search size={17}/><input type="search" placeholder="Search name or login" aria-label="Search name or login" value={query}
        onChange={event => { setQuery(event.target.value); setPage(0); }}/></label>
      <div className="on-filters" role="group" aria-label="Campus">
        {[{ key: '', name: 'All', count: students.length }, ...campuses].map(campus =>
          <button key={campus.key} type="button" aria-pressed={selected === campus.key} onClick={() => { setSelected(campus.key); setPage(0); }}>
            {campus.name}<b>{campus.count}</b>
          </button>)}
      </div>
    </div>
    <div className="on-line on-columns" aria-hidden="true"><span>Student</span><span>Campus</span><span>Current page</span></div>
    <ul className="on-rows">
      {matches.slice(start, start + PAGE_SIZE).map(student => <li className="on-line" key={student.login}>
        <div className="on-identity">
          <Avatar login={student.login} name={student.name} src={student.photo} size={34}/>
          <div><strong>{student.name || student.login}</strong>
            {sample ? <small>@{student.login}</small> : <a href={`https://profile.intra.42.fr/users/${encodeURIComponent(student.login)}`} target="_blank" rel="noopener noreferrer">@{student.login}<ArrowUpRight size={12}/></a>}
          </div>
        </div>
        <span className="on-location">{names.get(student.campus)}</span>
        <span className="on-route" title={student.path}>{student.path}</span>
      </li>)}
    </ul>
    {!matches.length && <p className="fa-empty">No matching students. Try another login or campus.</p>}
    <footer className="on-pager">
      <span role="status">{matches.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, matches.length)} of ${matches.length}` : '0 results'}</span>
      <button type="button" aria-label="Previous page" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={16}/></button>
      <button type="button" aria-label="Next page" disabled={current === last} onClick={() => setPage(current + 1)}><ChevronRight size={16}/></button>
    </footer>
  </section>;
}
