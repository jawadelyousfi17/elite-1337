'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Download, Pause, Play, X } from '@/components/icons';
import type { Wrapped, WrappedSlide } from '@/lib/wrapped';
import { STORY_H, STORY_W, drawWrappedSlide, type StoryFonts } from '@/lib/wrapped-canvas';
import { cn } from '@/lib/utils';

const TAP_MS = 250, COUNT_MS = 1_200;
const label = (slide: WrappedSlide) => [slide.eyebrow, slide.big, slide.title, slide.caption, ...(slide.rows ?? []).map((row) => `${row.label}: ${row.value}`)].filter(Boolean).join('. ');
/** Buttons on top of the story must not count as a tap on it. */
const own = { onPointerDown: (event: PointerEvent) => event.stopPropagation(), onPointerUp: (event: PointerEvent) => event.stopPropagation() };

/**
 * The year as full-screen stories: tap the right side for the next page, the left side to go back, hold to pause. Each
 * page is drawn on a canvas at story size, so the image a student downloads is exactly the page they see.
 */
export function WrappedStory({ wrapped, site, display }: { wrapped: Wrapped; site: string; display: string }) {
  const { slides, year } = wrapped;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [fonts, setFonts] = useState<StoryFonts | null>(null);
  const [images, setImages] = useState<ReadonlyMap<string, HTMLImageElement>>(new Map());
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pressed = useRef(0);
  const slide = slides[index];

  const go = useCallback((step: number) => setIndex((current) => Math.max(0, Math.min(slides.length - 1, current + step))), [slides.length]);

  // Draw only once both fonts are in, or the first page would show in a fallback font.
  useEffect(() => {
    let live = true;
    const next = { display, body: getComputedStyle(document.body).fontFamily };
    const loads = [[800, next.display], [500, next.display], [700, next.display], [500, next.body], [600, next.body]].map(([weight, family]) => document.fonts.load(`${weight} 40px ${family}`));
    Promise.all(loads).catch(() => null).then(() => { if (live) setFonts(next); });
    frame.current?.focus({ preventScroll: true });
    return () => { live = false; };
  }, [display]);

  // Every photo in the story (the student's own and the people they met), each decoded once.
  useEffect(() => {
    const links = [...new Set(slides.map((item) => item.face).filter((link): link is string => !!link))];
    let live = true;
    for (const link of links) {
      const image = new Image();
      image.decoding = 'async';
      image.src = link;
      image.decode().then(() => { if (live) setImages((current) => new Map(current).set(link, image)); }, () => null);
    }
    return () => { live = false; };
  }, [slides]);

  // Each page opens with its number counting up; with reduced motion it is drawn once, finished.
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !fonts) return;
    const draw = (t: number) => drawWrappedSlide(ctx, slide, year, fonts, images, site, t);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(1); return; }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => { const t = Math.min(1, (now - start) / COUNT_MS); draw(t); if (t < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); draw(1); };
  }, [slide, year, images, fonts, site]);

  useEffect(() => setNote(''), [index]);

  const down = (event: PointerEvent<HTMLDivElement>) => { if (event.button !== 0) return; pressed.current = Date.now(); setHeld(true); };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (!held) return;
    setHeld(false);
    if (Date.now() - pressed.current > TAP_MS) return;
    const box = event.currentTarget.getBoundingClientRect();
    go(event.clientX - box.left < box.width / 3 ? -1 : 1);
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); go(1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
    else if (event.key === ' ') { event.preventDefault(); setPaused((value) => !value); }
  };

  // The finished page (never a frame of the count-up) as a PNG download, ready to post as a story.
  const download = async () => {
    const node = canvas.current;
    if (!node || !fonts || busy) return;
    setBusy(true); setPaused(true);
    try {
      const full = document.createElement('canvas');
      full.width = STORY_W; full.height = STORY_H;
      drawWrappedSlide(full.getContext('2d')!, slide, year, fonts, images, site, 1);
      const blob = await new Promise<Blob | null>((resolve) => full.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('No image');
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = `elite-1337-wrapped-${year}-${slide.id}.png`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setNote('Saved. Post it as your story.');
    } catch { setNote('Could not make the image. Try again.'); }
    finally { setBusy(false); }
  };

  const stopped = paused || held || busy;
  return <section className="wr" aria-label={`Your ${year} Wrapped`}>
    <div ref={frame} className="wr-frame" tabIndex={0} role="group" aria-roledescription="story" aria-label={`Page ${index + 1} of ${slides.length}. Use the arrow keys to move, Space to pause.`}
      onPointerDown={down} onPointerUp={up} onPointerLeave={() => setHeld(false)} onPointerCancel={() => setHeld(false)} onKeyDown={keys} onContextMenu={(event) => event.preventDefault()}>
      <div className="wr-bars" aria-hidden="true">{slides.map((item, at) => <span key={item.id} className={cn(at < index && 'is-done')}>
        {at === index && <i key={index} className={cn(stopped && 'is-paused')} onAnimationEnd={() => go(1)}/>}
      </span>)}</div>
      <div className="wr-top">
        <button type="button" className="wr-icon" {...own} onClick={() => setPaused((value) => !value)} aria-label={paused ? 'Play' : 'Pause'}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button>
        <Link href="/leaderboard" className="wr-icon" {...own} aria-label="Close Wrapped"><X size={18}/></Link>
      </div>
      <canvas ref={canvas} width={STORY_W} height={STORY_H} className={cn('wr-canvas', !fonts && 'is-loading')} role="img" aria-label={label(slide)}/>
      <p className="wr-note" role="status">{note}</p>
      <button type="button" className="wr-share" {...own} onClick={download} data-umami-event="wrapped-download" data-umami-event-page={slide.id} disabled={busy || !fonts}><Download size={18}/>Download this story</button>
    </div>
  </section>;
}
