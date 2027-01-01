'use client';

import { useActionState, useState } from 'react';
import { Mail, Users, UserRound } from '@/components/icons';
import { LoginPicker } from '../login-picker';
import { deliverMessage } from './actions';

/** Keeps an unsent note intact when delivery fails and confirms the exact recipient. */
export function Composer({ directory, disabled }: { directory: Map<string, string | null>; disabled: boolean }) {
  const [all, setAll] = useState(false);
  const [review, setReview] = useState(false);
  const [login, setLogin] = useState('');
  const [body, setBody] = useState('');
  const [notice, action, busy] = useActionState(async (previous: string, form: FormData) => {
    const result = await deliverMessage(previous, form);
    if (result !== 'sent') return result;
    setBody('');
    setReview(false);
    window.dispatchEvent(new Event('inbox-refresh'));
    return all ? 'Announcement sent to all users.' : 'Sent to @' + login.trim().toLowerCase();
  }, '');
  const recipient = login.trim().toLowerCase();
  const valid = all || directory.has(recipient);
  const ready = !disabled && !busy && valid && !!body.trim();
  return <form action={action} className="ac-add ib-compose" aria-busy={busy}>
    <input type="hidden" name="audience" value={all ? 'all' : 'student'}/>
    <div className="ib-audience" role="group" aria-label="Recipients">
      <button type="button" disabled={busy} aria-pressed={!all} onClick={() => { setAll(false); setReview(false); }}><UserRound size={16}/>One student</button>
      <button type="button" disabled={busy} aria-pressed={all} onClick={() => setAll(true)}><Users size={17}/>All users</button>
    </div>
    <fieldset disabled={busy}>
      {!all && <LoginPicker directory={directory} onPick={setLogin}/>}
      {all && <p>Everyone with access to the site can read this announcement, including students who sign in later.</p>}
      {review ? <div className="ib-review">
        <input type="hidden" name="confirmation" value="all-users"/>
        <input type="hidden" name="body" value={body}/>
        <strong>Send this announcement to all users?</strong>
        <p>{body.trim()}</p>
      </div> : <>
        <label htmlFor="ib-body">Message</label>
        <textarea id="ib-body" name="body" value={body} required maxLength={2000} placeholder={all ? 'Share a site update…' : 'Write a private message…'}
          onChange={event => setBody(event.target.value)}/>
      </>}
    </fieldset>
    <div className="ib-submit">
      {review ? <button type="button" className="ib-revise" disabled={busy} onClick={() => setReview(false)}>Back to editing</button>
        : <span>{body.length.toLocaleString('en-US')} / 2,000</span>}
      {all && !review ? <button key="review" type="button" disabled={!ready} onClick={() => setReview(true)}>Review announcement</button>
        : <button key="send" type="submit" disabled={!ready}><Mail size={18}/>{busy ? 'Sending…' : all ? 'Send to all users' : valid ? 'Send to @' + recipient : 'Send message'}</button>}
    </div>
    {!all && !directory.size && <p role="status">Student search is unavailable. Refresh this page to try again.</p>}
    {notice && <p role="status">{notice}</p>}
  </form>;
}
