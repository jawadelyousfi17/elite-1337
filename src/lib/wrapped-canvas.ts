import type { WrappedSlide } from './wrapped';
import { WRAPPED_BASE as B, WRAPPED_THEMES } from './wrapped-themes';

/** Instagram and WhatsApp story size. */
export const STORY_W = 1080, STORY_H = 1920;
const PAD = 96, WIDTH = STORY_W - PAD * 2, CX = STORY_W / 2;
type Ctx = CanvasRenderingContext2D;
type Glow = readonly [string, string, string];
/** `display` draws numbers, headings and labels; `body` the sentences and row labels. Both are CSS font-family lists. */
export type StoryFonts = { display: string; body: string };
type Font = (weight: number, size: number, display?: boolean) => void;

/** Splits text into lines that fit `width` with the current font. */
export function wrapLines(measure: (text: string) => number, text: string, width: number, max = 3): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && measure(`${last} ${word}`) <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  kept[max - 1] = fit(measure, `${kept[max - 1]} ${lines.slice(max).join(' ')}`, width);
  return kept;
}

/** Cuts text with an ellipsis so it fits `width`. */
export function fit(measure: (text: string) => number, text: string, width: number): string {
  if (measure(text) <= width) return text;
  let cut = text;
  while (cut.length > 1 && measure(`${cut}…`) > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** The big number part way through its count-up: "959h" at t=.5 reads "480h". Words ("March") and logins never count. */
export function countUp(big: string, t: number): string {
  const match = /^(#?)(\d+(?:\.\d+)?)(\D.*)?$/.exec(big);
  if (!match || t >= 1) return big;
  const decimals = match[2].split('.')[1]?.length ?? 0, eased = 1 - (1 - Math.max(0, t)) ** 3;
  return `${match[1]}${(Number(match[2]) * eased).toFixed(decimals)}${match[3] ?? ''}`;
}

/** The school's blocky "1337", as rectangles on a 5x8 grid per digit, so it stays sharp at any size. */
const DIGITS: Record<string, [number, number, number, number][]> = {
  1: [[0, 0, 4, 1], [0, 1, 1, 1], [3, 0, 1, 8], [1, 7, 4, 1]],
  3: [[0, 0, 5, 1], [1, 3.5, 4, 1], [0, 7, 5, 1], [4, 0, 1, 8]],
  7: [[0, 0, 5, 1], [0, 1, 1, 1], [4, 0, 1, 8]],
};
/** Width of the logo in grid units: four digits 5 wide with 2.5 between them. */
export const LOGO_UNITS = 4 * 5 + 3 * 2.5;
/** Draws the 1337 logo with its top-left corner at (x, y); `unit` is one grid step in pixels (the logo is 8 units tall). */
export function drawLogo(ctx: Pick<CanvasRenderingContext2D, 'fillRect' | 'fillStyle'>, x: number, y: number, unit: number, color: string) {
  ctx.fillStyle = color;
  [...'1337'].forEach((digit, index) => { for (const [dx, dy, w, h] of DIGITS[digit]) ctx.fillRect(x + (index * 7.5 + dx) * unit, y + dy * unit, w * unit, h * unit); });
}

const alpha = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, '0')}`;

/** A soft light: a radial gradient that fades to nothing, so no blur filter is needed (Safari has none on canvas). */
function blob(ctx: Ctx, x: number, y: number, r: number, color: string, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, a)); g.addColorStop(.45, alpha(color, a * .45)); g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function aurora(ctx: Ctx, glow: Glow, strong = false) {
  const a = strong ? .75 : .6;
  blob(ctx, 80, 60, 640, glow[1], a); blob(ctx, 760, -40, 560, glow[0], a);
  blob(ctx, STORY_W - 40, STORY_H - 80, 680, glow[2], a); blob(ctx, 260, STORY_H + 40, 520, glow[0], a * .8);
}

/** Film grain, from a fixed seed so the shared image matches the page. */
let grainTile: HTMLCanvasElement | null = null;
function grain(ctx: Ctx) {
  if (!grainTile) {
    grainTile = document.createElement('canvas'); grainTile.width = grainTile.height = 160;
    const g = grainTile.getContext('2d')!, image = g.createImageData(160, 160);
    let seed = 1337;
    for (let i = 0; i < image.data.length; i += 4) { seed = (seed * 1664525 + 1013904223) >>> 0; const v = seed >>> 24; image.data[i] = image.data[i + 1] = image.data[i + 2] = v; image.data[i + 3] = 22; }
    g.putImageData(image, 0, 0);
  }
  ctx.fillStyle = ctx.createPattern(grainTile, 'repeat')!; ctx.fillRect(0, 0, STORY_W, STORY_H);
}

function stadium(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const r = w / 2;
  ctx.beginPath(); ctx.moveTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, 0); ctx.lineTo(x + w, y + h - r); ctx.arc(x + r, y + h - r, r, 0, Math.PI); ctx.closePath();
}

function ring(ctx: Ctx, glow: Glow) {
  const w = 800, h = 1300, x = CX - w / 2, y = 300;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, glow[1]); g.addColorStop(.5, glow[2]); g.addColorStop(1, glow[0]);
  ctx.strokeStyle = g;
  for (const [width, a] of [[120, .08], [70, .16], [36, .4], [16, 1]] as const) { ctx.globalAlpha = a; ctx.lineWidth = width; stadium(ctx, x, y, w, h); ctx.stroke(); }
  ctx.globalAlpha = 1;
}

/** Rings echoing out from the year, above and below it. */
const ECHO_Y = 820;
function echoes(ctx: Ctx, glow: Glow) {
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = .9 - i * .15; ctx.strokeStyle = glow[i % 3]; ctx.lineWidth = 30 - i * 4;
    ctx.beginPath(); ctx.ellipse(CX, ECHO_Y + side * (190 + i * 75), 150 + i * 70, 30 + i * 12, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function sparkle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = '#ffffff'; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? r * .18 : r; ctx.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d); }
  ctx.closePath(); ctx.fill(); blob(ctx, x, y, r * 1.4, '#ffffff', .35);
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

function avatar(ctx: Ctx, photo: HTMLImageElement | null, login: string, x: number, y: number, size: number, edge: string, initials: string) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, size / 2, 0, Math.PI * 2); ctx.clip();
  if (photo) ctx.drawImage(photo, x - size / 2, y - size / 2, size, size);
  else { ctx.fillStyle = '#141414'; ctx.fillRect(x - size / 2, y - size / 2, size, size); ctx.font = ctx.font.replace(/\d+px/, `${Math.round(size * .38)}px`); ctx.fillStyle = initials; ctx.textAlign = 'center'; ctx.fillText(login.slice(0, 2).toUpperCase(), x, y + size * .14); }
  ctx.restore();
  ctx.strokeStyle = edge; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, size / 2 + 6, 0, Math.PI * 2); ctx.stroke();
}

/**
 * Draws one story page at 1080x1920 with the same words and colours as the page on screen. `images` holds the decoded
 * photos by link, all from the signed same-origin proxy so the canvas can still be exported; `t` (0 to 1) is the count-up.
 */
export function drawWrappedSlide(ctx: Ctx, slide: WrappedSlide, year: number, fonts: StoryFonts, images: ReadonlyMap<string, HTMLImageElement>, site: string, t = 1) {
  const photo = slide.face ? images.get(slide.face) ?? null : null;
  const theme = WRAPPED_THEMES[slide.theme], glow = theme.glow as Glow;
  const font: Font = (weight, size, display = false) => { ctx.font = `${weight} ${size}px ${display ? fonts.display : fonts.body}`; };
  const measure = (text: string) => ctx.measureText(text).width;
  const center = (text: string, y: number, color: string) => { ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, CX, y); };
  const bigText = (text: string, max: number, width: number) => { let size = max; font(800, size, true); while (measure(text) > width && size > 70) font(800, size -= 8, true); return size; };
  ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1;
  ctx.fillStyle = B.bg; ctx.fillRect(0, 0, STORY_W, STORY_H);
  const big = slide.variant === 'intro' || slide.variant === 'card' ? slide.big : countUp(slide.big, t);

  if (slide.variant === 'card') drawCard(ctx, slide, year, glow, photo, font, measure);
  else {
    if (slide.variant === 'intro') { blob(ctx, CX, ECHO_Y, 700, glow[1], .25); echoes(ctx, glow); }
    else { aurora(ctx, glow, slide.variant === 'ring'); if (slide.variant === 'ring') ring(ctx, glow); }

    const textW = slide.variant === 'ring' ? 640 : WIDTH;
    const rows = slide.rows ?? [], rowsH = rows.length ? rows.length * 92 + 40 : 0;
    // Words sit in the middle of the page, or of the space above the rows.
    const titleLines = (font(500, slide.variant === 'intro' ? 48 : 54, true), wrapLines(measure, slide.title, textW)), captionLines = slide.caption ? (font(500, 42), wrapLines(measure, slide.caption, textW)) : [];
    const size = slide.variant === 'intro' ? bigText(slide.big, 260, 640) : bigText(slide.big, slide.variant === 'ring' ? 190 : 260, textW);
    // A page about a person opens with their photo above the words.
    const face = slide.face !== undefined && slide.variant !== 'intro' ? 220 : 0;
    const blockH = (face ? face + 40 : 0) + 70 + size * .95 + 30 + titleLines.length * 72 + (captionLines.length ? 24 + captionLines.length * 56 : 0);
    const room = slide.variant === 'intro' ? [0, STORY_H] : [200, STORY_H - 180 - rowsH];
    let y = slide.variant === 'intro' ? ECHO_Y - size * .45 : room[0] + (room[1] - room[0] - blockH) / 2;

    if (face) { font(800, 80, true); avatar(ctx, photo, slide.big, CX, y + face / 2, face, theme.accent, theme.accent); y += face + 40; }
    font(500, 32, true); center(slide.eyebrow.toUpperCase(), slide.variant === 'intro' ? 225 : y + 40, theme.eyebrow);
    if (slide.variant !== 'intro') y += 70;
    y += size * .9; font(800, size, true);
    // A soft glow under the number, then the number itself.
    ctx.shadowColor = alpha(glow[0], .55); ctx.shadowBlur = 60; center(big, y, theme.accent); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    if (slide.variant === 'intro') y = 1400;
    else y += 30;
    font(500, slide.variant === 'intro' ? 48 : 54, true);
    for (const line of titleLines) { y += 72; center(line, y, B.ink); }
    if (captionLines.length) { y += 24; font(500, 42); for (const line of captionLines) { y += 56; center(line, y, B.muted); } }

    if (rows.length) {
      let ry = STORY_H - 180 - rowsH;
      ctx.fillStyle = B.panel; roundRect(ctx, PAD - 24, ry, WIDTH + 48, rowsH, 40); ctx.fill();
      ry += 20;
      for (const [index, row] of rows.entries()) {
        if (index) { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(PAD + 12, ry, WIDTH - 24, 2); }
        font(500, 38, true); const valueW = measure(row.value); ctx.fillStyle = B.ink; ctx.textAlign = 'right'; ctx.fillText(row.value, STORY_W - PAD - 12, ry + 62);
        font(500, 42); ctx.fillStyle = B.muted; ctx.textAlign = 'left'; ctx.fillText(fit(measure, row.label, WIDTH - valueW - 60), PAD + 12, ry + 62);
        ry += 92;
      }
    }
  }

  grain(ctx);
  // The school logo and the site sit at the top like an app bar; the bottom stays free for the download button.
  drawLogo(ctx, PAD, 92, 4.5, B.ink);
  font(500, 28, true); ctx.fillStyle = B.muted; ctx.textAlign = 'left'; ctx.fillText(`Wrapped ${year}`, PAD + LOGO_UNITS * 4.5 + 28, 126);
  ctx.fillStyle = B.ink; ctx.textAlign = 'right'; ctx.fillText(site, STORY_W - PAD, 126);
  ctx.textAlign = 'left';
}

/** The summary as a collectible card: a holographic gradient, the student's photo, their numbers and a ticket stamp. */
function drawCard(ctx: Ctx, slide: WrappedSlide, year: number, glow: Glow, photo: HTMLImageElement | null, font: Font, measure: (text: string) => number) {
  aurora(ctx, glow);
  const x = 110, y = 290, w = STORY_W - 220, h = 1340, stub = 120;
  font(500, 32, true); ctx.fillStyle = WRAPPED_THEMES.black.eyebrow; ctx.textAlign = 'center'; ctx.fillText(slide.eyebrow.toUpperCase(), CX, 215);

  ctx.save(); ctx.shadowColor = alpha(glow[1], .6); ctx.shadowBlur = 90;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  B.card.forEach((color, index) => g.addColorStop(index / (B.card.length - 1), color));
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 44); ctx.fill(); ctx.restore();
  // A diagonal sheen and the perforated line before the stamp.
  ctx.save(); roundRect(ctx, x, y, w, h, 44); ctx.clip();
  const sheen = ctx.createLinearGradient(x, y + h * .2, x + w, y + h * .55);
  sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(.5, 'rgba(255,255,255,.45)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(x, y, w, h); ctx.restore();
  ctx.fillStyle = 'rgba(11,15,12,.35)'; for (let dy = y + 40; dy < y + h - 30; dy += 34) ctx.fillRect(x + w - stub, dy, 4, 16);
  ctx.save(); ctx.translate(x + w - stub / 2 + 14, y + h / 2); ctx.rotate(Math.PI / 2); font(800, 44, true); ctx.fillStyle = B.cardInk; ctx.textAlign = 'center'; ctx.fillText(`${year} WRAPPED`, 0, 0); ctx.restore();

  drawLogo(ctx, x + 50, y + 50, 4, B.cardInk);
  const inner = w - stub, cx = x + inner / 2;
  font(800, 100, true); avatar(ctx, photo, slide.big, cx, y + 260, 320, B.cardInk, WRAPPED_THEMES.mint.accent);
  let size = 84; font(800, size, true); while (measure(slide.big) > inner - 100 && size > 48) font(800, size -= 6, true);
  ctx.fillStyle = B.cardInk; ctx.textAlign = 'center'; ctx.fillText(fit(measure, slide.big, inner - 80), cx, y + 560);
  font(500, 42); ctx.fillStyle = B.cardMuted; ctx.fillText(fit(measure, slide.title, inner - 80), cx, y + 630);
  let ry = y + 700;
  for (const row of slide.rows ?? []) {
    ctx.fillStyle = 'rgba(11,15,12,.14)'; ctx.fillRect(x + 60, ry, inner - 120, 3);
    font(700, 38, true); const valueW = measure(row.value); ctx.fillStyle = B.cardInk; ctx.textAlign = 'right'; ctx.fillText(row.value, x + inner - 60, ry + 76);
    font(500, 42); ctx.fillStyle = B.cardMuted; ctx.textAlign = 'left'; ctx.fillText(fit(measure, row.label, inner - 180 - valueW), x + 60, ry + 76);
    ry += 112;
  }
  sparkle(ctx, x + 10, y + 120, 56); sparkle(ctx, x + w - 20, y + h - 160, 72); sparkle(ctx, x + w - 60, y - 10, 36); sparkle(ctx, x + 40, y + h + 10, 30);
  ctx.textAlign = 'left';
}
