'use client';

import { useState } from 'react';
import { Avatar } from '@/components/avatar';
import { Search } from '@/components/icons';

/** Keeps manual entry available when rankings are incomplete. */
export function LoginPicker({ directory, onPick }: { directory: Map<string, string | null>; onPick?: (login: string) => void }) {
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const term = value.trim().toLowerCase();
  const matches = open && term ? [...directory.keys()].filter(login => login.includes(term))
    .sort((a, b) => a.indexOf(term) - b.indexOf(term) || a.localeCompare(b)).slice(0, 6) : [];
  function choose(login: string) {
    setValue(login);
    onPick?.(login);
    setOpen(false);
  }
  return <div className="ad-search">
    <label htmlFor="ac-login">42 login</label>
    <div className="ad-field">
      {directory.has(term) ? <Avatar login={term} src={directory.get(term)} size={26}/> : <Search size={18}/>}
      <input id="ac-login" name="login" required minLength={2} maxLength={40} pattern={'[A-Za-z0-9_.\\-]+'}
        placeholder="Search by login" autoComplete="off" role="combobox" aria-autocomplete="list"
        aria-expanded={!!matches.length} aria-controls="ad-results" aria-activedescendant={matches[index] ? 'ad-match-'+index : undefined}
        value={value} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onChange={event => { setValue(event.target.value); onPick?.(event.target.value); setIndex(0); setOpen(true); }}
        onKeyDown={event => {
          if (event.key === 'Escape') setOpen(false);
          if (!matches.length) return;
          if (event.key === 'Enter' && matches[index]) {
            event.preventDefault();
            choose(matches[index]);
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setIndex((index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
          }
        }}/>
    </div>
    <div id="ad-results" role="listbox" aria-label="Matching students" hidden={!matches.length}>
      {matches.map((login, i) => <div key={login} id={'ad-match-'+i} role="option" aria-selected={index === i}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(login)}>
        <Avatar login={login} src={directory.get(login)} size={30}/>{login}
      </div>)}
    </div>
  </div>;
}
