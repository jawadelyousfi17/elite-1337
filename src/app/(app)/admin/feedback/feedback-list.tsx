'use client';

import { useState, useTransition } from 'react';
import { removeFeedback } from './actions';
import { Bug, Sparkle, ChatText, Trash } from '@/components/icons';
import Link from 'next/link';
import { timeAgo } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { FeedbackEntry, FeedbackKind } from '@/lib/feedback';

const LABELS: Record<FeedbackKind, string> = { bug: 'Bug', idea: 'Idea', other: 'Other' };

/** Keeps filter counts in sync while sample removals stay in this browser. */
export function FeedbackList({ entries, sample, kind, kinds, now }: {
  entries: FeedbackEntry[]; sample: boolean; kind: FeedbackKind | null; kinds: readonly FeedbackKind[]; now: number;
}) {
  const [removed, setRemoved] = useState<number[]>([]);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);
  const visible = entries.filter(entry => !removed.includes(entry.id));
  function remove(id: number) {
    setError(false);
    startTransition(async () => {
      if (sample || await removeFeedback(id).catch(() => false)) {
        setRemoved(current => [...current, id]);
        setConfirming(null);
      } else setError(true);
    });
  }
  const shown = visible.filter((entry) => !kind || entry.kind === kind);
  const count = (value: FeedbackKind | null) => visible.filter((entry) => !value || entry.kind === value).length;

  return <>
      <nav className="fa-filters" aria-label="Filter by type">
        {([null, ...kinds] as const).map((value) => <Link key={value ?? 'all'} scroll={false} href={`/admin/feedback?preview=${sample ? '1' : '0'}${value ? '&kind=' + value : ''}`} className={cn('fa-filter', kind === value && 'is-picked')} aria-current={kind === value ? 'page' : undefined}>
          {value ? LABELS[value] : 'All'} <span>{count(value)}</span>
        </Link>)}
      </nav>
      {!shown.length ? <p className="fa-empty">No feedback yet.</p>
        : <ol className="fa-list">
          {shown.map((entry) => <li key={entry.id} className="fa-item">
            <div className="fa-meta">
              <span className="ad-tile" data-tone={entry.kind === 'bug' ? 'rose' : entry.kind === 'idea' ? 'gold' : 'blue'}>{entry.kind === 'bug' ? <Bug size={17}/> : entry.kind === 'idea' ? <Sparkle size={17}/> : <ChatText size={17}/>}</span>
              <span className={cn('fa-kind', `is-${entry.kind}`)}>{LABELS[entry.kind]}</span>
              {entry.login && sample ? <strong>{entry.login}</strong> : entry.login ? <a href={`https://profile.intra.42.fr/users/${encodeURIComponent(entry.login)}`} target="_blank" rel="noreferrer">{entry.login}</a> : <span>Anonymous</span>}
              <time dateTime={entry.createdAt} title={new Date(entry.createdAt).toLocaleString('en-GB', { timeZone: 'Africa/Casablanca' })}>{timeAgo(entry.createdAt, now)}</time>
            </div>
            <p className="fa-message">{entry.message}</p>
            <div className="fa-bottom">
              <p className="fa-context">{entry.page || '—'} · {entry.screen || '—'}</p>
              {confirming === entry.id ? <div className="fa-confirm">
                <span>{sample ? 'Remove sample?' : 'Permanently delete?'}</span>
                <button type="button" disabled={pending} onClick={() => setConfirming(null)}>Cancel</button>
                <button type="button" disabled={pending} className="fa-delete" onClick={() => remove(entry.id)}>{pending ? 'Deleting…' : 'Delete'}</button>
                {error && <span role="alert">Couldn’t delete this report. Try again.</span>}
              </div> : <button className="fa-delete" type="button" disabled={pending} aria-label={`Delete feedback ${entry.id}`} onClick={() => { setConfirming(entry.id); setError(false); }}><Trash size={16}/>Delete</button>}
            </div>
          </li>)}
        </ol>}
  </>;
}
