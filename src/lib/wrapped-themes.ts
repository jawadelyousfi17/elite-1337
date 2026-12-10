/**
 * Story colours: three glows that light a near-black page, the colour of the big number, and the ink. Fixed in both
 * site themes, like the landing page. `card` is the holographic gradient of the summary card.
 */
export const WRAPPED_THEMES = {
  black: { glow: ['#cafbd2', '#9b6cff', '#ff8a6b'], accent: '#cafbd2', eyebrow: '#edc5f9' },
  mint: { glow: ['#cafbd2', '#3fd47a', '#7cc4ff'], accent: '#cafbd2', eyebrow: '#cafbd2' },
  lilac: { glow: ['#edc5f9', '#9b6cff', '#ff7fc8'], accent: '#edc5f9', eyebrow: '#edc5f9' },
  lemon: { glow: ['#fff3a3', '#c8f06a', '#ff9f5a'], accent: '#fff3a3', eyebrow: '#fff3a3' },
  sky: { glow: ['#bfe3ff', '#5b8cff', '#9b6cff'], accent: '#bfe3ff', eyebrow: '#bfe3ff' },
  peach: { glow: ['#ffd6bf', '#ff6f61', '#edc5f9'], accent: '#ffd6bf', eyebrow: '#ffd6bf' },
} as const;
export type WrappedTheme = keyof typeof WRAPPED_THEMES;

/** How a page is drawn: plain glow, a glowing ring around the words, the summary card, or the opening rings. */
export type WrappedVariant = 'stat' | 'ring' | 'card' | 'intro';

export const WRAPPED_BASE = { bg: '#050505', ink: '#f9f9f9', muted: '#a9a9a9', panel: 'rgba(255,255,255,.07)', card: ['#cafbd2', '#bfe3ff', '#edc5f9', '#fff3a3'], cardInk: '#0b0f0c', cardMuted: '#3f4a44' } as const;
