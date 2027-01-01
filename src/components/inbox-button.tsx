'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { FeedbackButton } from './feedback-button';
import { Dialog } from 'radix-ui';
import { Check, ChevronLeft, RefreshCw, X } from '@/components/icons';
import type { InboxMessage } from '@/lib/inbox';
import { markInboxRead } from './inbox-actions';

type InboxResponse = { unread: number; messages?: InboxMessage[]; more?: boolean };
const date = (sent: string) => new Date(sent).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

/** Shows the unread count across signed-in pages, fetching private text only when opened. */
export function InboxButton({ login }: { login: string }) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [more, setMore] = useState(false);
  const [selected, setSelected] = useState<InboxMessage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const back = useRef<HTMLButtonElement>(null);

  const load = useCallback(async (list: boolean, before?: string) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (list) { setBusy(true); setError(''); }
    try {
      const params = new URLSearchParams();
      if (list) params.set('list', '1');
      if (before) params.set('before', before);
      const response = await fetch('/api/inbox?' + params, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Unavailable');
      const data: InboxResponse = await response.json();
      if (controller.signal.aborted) return;
      setUnread(data.unread);
      if (data.messages) {
        const rows = data.messages;
        setMessages(current => before ? [...current, ...rows] : rows);
        setMore(!!data.more);
      }
    } catch {
      if (list && !controller.signal.aborted) setError('Could not load your inbox. Refresh to try again.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const update = () => {
      if (document.visibilityState === 'visible' && !busy) void load(open && !selected && messages.length <= 20);
    };
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('inbox-refresh', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('inbox-refresh', update);
    };
  }, [open, selected, load, messages.length, busy]);
  useEffect(() => {
    void load(false);
    return () => request.current?.abort();
  }, [load]);

  useEffect(() => {
    if (selected) back.current?.focus();
  }, [selected]);

  async function view(message: InboxMessage) {
    setSelected(message);
    setError('');
    if (message.read) return;
    const saved = await markInboxRead(message.id).catch(() => false);
    if (!saved) { setError('Could not mark this message as read. Reopen it to retry.'); return; }
    setMessages(current => current.map(row => row.id === message.id ? { ...row, read: true } : row));
    void load(false);
  }
  function change(next: boolean) {
    setOpen(next);
    setSelected(null);
    setError('');
    if (next) void load(true);
    else { request.current?.abort(); setBusy(false); setMessages([]); }
  }
  const count = unread > 99 ? '99+' : unread ? String(unread) : '';
  return <>
    <FeedbackButton login={login} count={count} openInbox={() => change(true)}/>
    <Dialog.Root open={open} onOpenChange={change}>
    <Dialog.Trigger className="sv-pill fb-pill ib-pill" aria-label={unread ? `Inbox, ${unread} unread` : 'Inbox'}>
      <Image src="/assets/feedback/sent.webp" alt="" width={28} height={28}/><span>Inbox</span>
      <em className="nav-new" aria-hidden="true">New!</em>
      {count && <b className="ib-count" aria-hidden="true">{count}</b>}
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="sv-overlay"/>
      <Dialog.Content className="sv-dialog ib-dialog" aria-describedby={undefined}>
        <Dialog.Close className="sv-close" aria-label="Close inbox"><X size={16}/></Dialog.Close>
        <Dialog.Title className="sv-title">Inbox</Dialog.Title>
        {selected ? <article className="ib-note">
          <button ref={back} type="button" className="ib-back" onClick={() => { setSelected(null); setError(''); }}><ChevronLeft size={15}/>All messages</button>
          <strong>From @{selected.sender}</strong>
          {selected.recipient === '*' && <small className="ib-announcement">Announcement · All users</small>}
          <time dateTime={selected.sent}>{date(selected.sent)}</time>
          <p>{selected.body}</p>
        </article> : <>
          <div className="ib-toolbar"><span>{unread ? unread + ' unread' : 'Messages from admins'}</span>
            <button type="button" onClick={() => load(true)} disabled={busy} aria-label="Refresh inbox"><RefreshCw size={17}/></button></div>
          {messages.map(message => <button key={message.id} className="ib-entry" disabled={busy} onClick={() => view(message)}>
            <span className="ib-state">{message.read ? <Check size={14}/> : <i aria-label="Unread"/>}</span>
            <span><strong>@{message.sender}{message.recipient === '*' && <em className="ib-announcement">Announcement</em>}</strong><time dateTime={message.sent}>{date(message.sent)}</time><small>{message.body}</small></span>
          </button>)}
          {busy ? <p className="sv-lead" role="status">Loading…</p> : !messages.length && !error && <p className="sv-lead">Your inbox is empty.</p>}
          {more && <button className="sv-secondary" disabled={busy} onClick={() => load(true, messages.at(-1)?.id)}>Older messages</button>}
        </>}
        {error && <p role="alert">{error}</p>}
      </Dialog.Content>
    </Dialog.Portal>
    </Dialog.Root>
  </>;
}
