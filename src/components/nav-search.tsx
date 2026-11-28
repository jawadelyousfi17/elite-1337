'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { Avatar } from '@/components/avatar';
import { ArrowUpRight, Calculator, ChartNoAxesCombined, Check, Clock3, Cohort, Corrections, FolderKanban, LockKeyhole, Search, Snowflake, Trophy, UserRound, X } from '@/components/icons';
import { matchShortcuts, type Shortcut, type Tone } from '@/lib/command-search';
import { pastel } from '@/components/rank-row';
import { cn } from '@/lib/utils';

type StudentHit = { id: number; login: string; name: string | null; level: number; blackholed: boolean; photo: string | null; campus: string | null; campusId: number | null; cohort: string | null; cohortRank: number | null; frozen: boolean; waiting: number; locked: number };
type ProjectHit = { slug: string; name: string; waiting: number };
type Item = { key: string; icon: ReactNode; tone?: Tone; title: string; sub?: ReactNode; tag?: ReactNode; flags?: ReactNode; intra?: string; student?: boolean; lost?: boolean; run: () => void };

const ICONS: Record<Shortcut['icon'], ReactNode> = {
  Trophy: <Trophy size={18} weight="bold"/>, ChartNoAxesCombined: <ChartNoAxesCombined size={18} weight="bold"/>, Corrections: <Corrections size={18} weight="bold"/>, Clock3: <Clock3 size={18} weight="bold"/>, Check: <Check size={18} weight="bold"/>,
  X: <X size={18} weight="bold"/>, LockKeyhole: <LockKeyhole size={18} weight="bold"/>, Calculator: <Calculator size={18} weight="bold"/>, UserRound: <UserRound size={18} weight="bold"/>, Cohort: <Cohort size={18} weight="bold"/>,
};
/** Opens on "/" or Ctrl/Cmd+K from anywhere, unless the student is already typing in a field. */
const isShortcut = (event: KeyboardEvent) => (event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !(event.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]'));

/**
 * The navbar command center: students, projects and page shortcuts in one search. A student opens Corrections filtered to them.
 */
export function NavSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [students, setStudents] = useState<StudentHit[]>([]);
  const [projects, setProjects] = useState<ProjectHit[]>([]);
  const [status, setStatus] = useState<'idle' | 'searching' | 'done' | 'failed'>('idle');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const term = q.trim();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (isShortcut(event)) { event.preventDefault(); setOpen(true); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (term.length < 2) { setStudents([]); setProjects([]); setStatus('idle'); return; }
    const controller = new AbortController();
    setStatus('searching');
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.json(); })
        .then((data: { students?: StudentHit[]; projects?: ProjectHit[] }) => { setStudents(data.students ?? []); setProjects(data.projects ?? []); setStatus('done'); })
        .catch((error) => { /* aborted: a newer search took over */ if (error?.name !== 'AbortError') { setStudents([]); setProjects([]); setStatus('failed'); } });
    }, 140);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term]);

  const go = (href: string) => { setOpen(false); router.push(href); };
  // The student's own campus, so their waiting projects are listed even when it is not the viewer's.
  const openStudent = (hit: StudentHit) => go(`/corrections?${new URLSearchParams({ ...(hit.campusId ? { campus: String(hit.campusId) } : {}), q: hit.login }).toString()}`);
  const openProject = (slug: string) => go(`/corrections?project=${encodeURIComponent(slug)}`);

  const sections = useMemo(() => {
    const shortcut = (item: Shortcut): Item => ({ key: `go-${item.id}`, icon: ICONS[item.icon], tone: item.tone, title: item.label, run: () => go(item.href) });
    if (!term) return [{ title: 'Go to', items: matchShortcuts('').map(shortcut) }];
    return [
      { title: 'Students', items: students.map((hit): Item => ({
        key: `s-${hit.id}`, icon: <Avatar login={hit.login} src={hit.photo} size={40}/>, title: hit.login, intra: hit.login, student: true, lost: hit.blackholed,
        flags: <>{hit.frozen && <i className="ns-flag is-frozen" title="Frozen"><Snowflake size={12} weight="bold"/>Frozen</i>}{hit.waiting > 0 && <i className="ns-flag is-waiting" title="Waiting for correction"><Clock3 size={12} weight="bold"/>{hit.waiting} waiting</i>}{hit.locked > 0 && <i className="ns-flag is-locked" title="In a locked team"><LockKeyhole size={12} weight="bold"/>Locked</i>}</>,
        sub: <><b>Level {hit.level.toFixed(2)}</b>{[hit.cohort, hit.campus].filter(Boolean).map((part) => ` · ${part}`).join('')}</>,
        tag: hit.blackholed ? <span className="ns-lost">Blackholed</span> : hit.cohortRank ? <span className="ns-rankball" style={{ '--pastel': pastel(hit.cohortRank) } as React.CSSProperties} aria-label={`Rank ${hit.cohortRank} in their cohort`} title="Rank in their cohort">{hit.cohortRank}</span> : undefined,
        run: () => openStudent(hit) })) },
      { title: 'Projects', items: projects.map((hit): Item => ({ key: `p-${hit.slug}`, icon: <FolderKanban size={18} weight="bold"/>, tone: hit.waiting ? 'yellow' : 'sky', title: hit.name, tag: hit.waiting ? <em>{hit.waiting} waiting</em> : undefined, run: () => openProject(hit.slug) })) },
      { title: 'Go to', items: matchShortcuts(term).map(shortcut) },
    ].filter((section) => section.items.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, students, projects]);
  const items = sections.flatMap((section) => section.items);
  useEffect(() => setActive(0), [term, students, projects]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((i) => Math.min(items.length - 1, i + 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (event.key === 'Enter' && items[active]) { event.preventDefault(); items[active].run(); }
  };
  let index = -1;

  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger className="ns-button" aria-label="Search students, projects and pages" title="Search (/ or Ctrl K)"><Search size={20}/></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="ns-overlay"/>
      <Dialog.Content className="ns-dialog" aria-describedby={undefined} onOpenAutoFocus={(event) => { event.preventDefault(); input.current?.focus(); }}>
        <Dialog.Title className="sr-only">Search</Dialog.Title>
        <>
          <div className="ns-field">
            {status === 'searching' ? <i className="race-vs-spin" role="status" aria-label="Searching"/> : <Search size={20} className="ns-field-icon" aria-hidden="true"/>}
            <input ref={input} value={q} onChange={(event) => setQ(event.target.value)} onKeyDown={onKeyDown} placeholder="Search students, projects or pages" maxLength={40} autoComplete="off" spellCheck={false}
              aria-label="Search students, projects or pages" role="combobox" aria-expanded={items.length > 0} aria-controls="ns-results" aria-activedescendant={items[active] ? `ns-${items[active].key}` : undefined}/>
            {q ? <button type="button" className="ns-clear" aria-label="Clear search" onClick={() => { setQ(''); input.current?.focus(); }}><X size={15}/></button> : <kbd className="ns-kbd">Esc</kbd>}
          </div>
          <div className="ns-results" id="ns-results" role="listbox" aria-label="Results">
            {sections.map((section) => <section key={section.title} className="ns-section">
              <h3>{section.title}</h3>
              {section.items.map((item) => { index++; const i = index; return <div key={item.key} id={`ns-${item.key}`} role="option" aria-selected={i === active} className={cn('ns-item', item.student && 'is-student', item.lost && 'is-lost', i === active && 'is-active')}
                onPointerEnter={() => setActive(i)} onPointerDown={(event) => event.preventDefault()} onClick={item.run}>
                <span className={cn('ns-item-icon', item.tone && `is-${item.tone}`)}>{item.icon}</span>
                <span className="ns-item-text"><b>{item.title}{item.flags}</b>{item.sub && <small>{item.sub}</small>}</span>
                {item.intra && <a className="ns-intra" href={`https://profile.intra.42.fr/users/${encodeURIComponent(item.intra)}`} target="_blank" rel="noopener noreferrer" data-no-pending aria-label={`Open ${item.intra} on 42 Intra`} title="Open on 42 Intra" onClick={(event) => event.stopPropagation()}>Intra<ArrowUpRight size={13} weight="bold"/></a>}
                {item.tag}
              </div>; })}
            </section>)}
            {term.length >= 2 && status !== 'searching' && !students.length && !projects.length && <p className="ns-hint">{status === 'failed' ? 'Search is not available right now. Try again in a minute.' : `No student or project matches “${term}”.`}</p>}
            {term.length === 1 && <p className="ns-hint">Type one more letter to search students and projects.</p>}
          </div>
        </>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
