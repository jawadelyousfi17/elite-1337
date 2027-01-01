'use client';

import { useState } from 'react';
import { CustomBadge } from '@/components/custom-badge';
import { Check, Plus, Search } from '@/components/icons';
import { DEFAULT_BADGE_COLOR } from '@/lib/custom-badge-color';
import type { CustomBadge as Badge } from '@/lib/custom-badge-rules';
import terms from '@/lib/badge-terms.json';
import glyphs from '@/lib/badge-glyphs.json';
import { BadgeColors } from './colors';

const favorites = ['star', 'trophy', 'shield', 'heart', 'crown', 'gem', 'medal', 'award', 'bolt', 'rocket', 'fire', 'code'];
const names = [...new Set([...favorites, ...Object.keys(terms)])];

/** Lets admins inspect the final badge before assigning or updating it. */
export function BadgeEditor({ initial, disabled }: { initial?: Badge; disabled: boolean }) {
  const [icon, setIcon] = useState(initial?.icon ?? 'star');
  const [color, setColor] = useState(initial?.color ?? DEFAULT_BADGE_COLOR);
  const [label, setLabel] = useState(initial?.label ?? '');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(30);
  const words = query.toLowerCase().trim().split(/[\s-]+/);
  const matches = query.trim() ? names.filter(name => words.every(word => terms[name as keyof typeof terms].includes(word)))
    .sort((a, b) => Number(b.startsWith(words[0])) - Number(a.startsWith(words[0]))) : names;
  return <>
    {!initial && <label>Badge name<input name="label" required maxLength={24} placeholder="Community Helper"
      value={label} onChange={event => setLabel(event.target.value)}/></label>}
    <input type="hidden" name="icon" value={icon}/>
    <div className="cb-studio">
      <div className="cb-library">
        <div className="cb-find"><Search size={17}/><input type="search" aria-label="Search Font Awesome icons"
          placeholder="Search Font Awesome icons" value={query} onChange={event => {
            setLimit(30);
            setQuery(event.target.value);
            event.target.closest('.cb-library')?.querySelector('.cb-grid')?.scrollTo(0, 0);
          }}/></div>
        <div className="cb-grid" role="group" aria-label="Font Awesome icons">
          {matches.slice(0, limit).map(name => <button key={name} type="button" title={name} aria-label={name}
            aria-pressed={icon === name} onClick={() => setIcon(name)}>
            <span aria-hidden="true" className="cb-glyph">{glyphs[name as keyof typeof glyphs]}</span>
          </button>)}
          {matches.length > limit && <button type="button" className="cb-more" onClick={() => setLimit(limit + 60)}>Show more · {matches.length} icons</button>}
          {!matches.length && <small>No icons found. Try “award” or “code”.</small>}
        </div>
      </div>
      <div className="cb-design">
        <div className="cb-preview"><CustomBadge badge={{ icon, color, label: label.trim() || 'Community Helper' }}/></div>
        <BadgeColors initial={color} onChange={setColor}/>
      </div>
    </div>
    <button type="submit" disabled={disabled}>{initial ? <Check size={16}/> : <Plus size={16}/>}{initial ? 'Save badge' : 'Assign badge'}</button>
  </>;
}
