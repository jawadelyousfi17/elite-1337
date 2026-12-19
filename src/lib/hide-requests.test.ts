import { describe, expect, it } from 'vitest';
import { hideRequestPayload } from './hide-requests';
import { hideRequestSchema, requestsFirst } from './hide-request-rules';

describe('hide requests', () => {
  it('needs a reason of at least 10 characters and the acknowledgement', () => {
    expect(hideRequestSchema.safeParse({ reason: 'I prefer privacy', acknowledged: true }).success).toBe(true);
    expect(hideRequestSchema.safeParse({ reason: 'too short', acknowledged: true }).success).toBe(false);
    expect(hideRequestSchema.safeParse({ reason: '   short   ', acknowledged: true }).success).toBe(false);
    expect(hideRequestSchema.safeParse({ reason: 'I prefer privacy', acknowledged: false }).success).toBe(false);
  });
  it('builds a Discord message that cannot ping anyone', () => {
    const body = hideRequestPayload('jel-yous', 'I prefer privacy');
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(body.embeds[0].description).toBe('I prefer privacy');
  });
  it('tells the team whether the removal was already applied', () => {
    expect(hideRequestPayload('jel-yous', 'I prefer privacy', true).embeds[0].fields[0].value).toMatch(/^Already applied/);
    expect(hideRequestPayload('jel-yous', 'I prefer privacy', false).embeds[0].fields[0].value).toMatch(/^Automatic removal failed/);
  });
});

describe('requestsFirst', () => {
  it('lists students still waiting to be removed first and keeps the rest in order', () => {
    const rows = [{ login: 'a', anonymized: false }, { login: 'b', anonymized: false }, { login: 'c', anonymized: true }, { login: 'd', anonymized: false }];
    expect(requestsFirst(rows, new Set(['d', 'c'])).map((row) => row.login)).toEqual(['d', 'a', 'b', 'c']);
  });
});
