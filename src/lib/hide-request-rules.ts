import { z } from 'zod';

/** The rules of a profile removal request, shared by the dialog (browser) and the server. */
export const MIN_REASON = 10, MAX_REASON = 1000;
export const hideRequestSchema = z.object({ reason: z.string().trim().min(MIN_REASON).max(MAX_REASON), acknowledged: z.literal(true) });
export type HideRequestInput = z.input<typeof hideRequestSchema>;
export type HideRequestResult = 'sent' | 'invalid' | 'limited' | 'unavailable';

/** Students still waiting to be removed come first in User access, so a request is never buried in the list. */
export function requestsFirst<T extends { login: string; anonymized: boolean }>(controls: T[], requested: ReadonlySet<string>): T[] {
  const waiting = (control: T) => requested.has(control.login) && !control.anonymized;
  return [...controls].sort((a, b) => Number(waiting(b)) - Number(waiting(a)));
}
