'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import { cn } from '@/lib/utils';

// Short label: the top bar only fits a word as wide as "Offers"; longer ones push "Me" onto a second line.
const xp = { href: '/xp', label: 'XP', art: '/assets/navigation/xp.png' };
const shared = [
  { href: '/leaderboard', label: 'Ranks', art: '/assets/navigation/ranks.png' },
  { href: '/stats', label: 'Stats', art: '/assets/navigation/stats.png' },
  { href: '/corrections', label: 'Corrections', art: '/assets/navigation/corrections.png' },
  xp,
];
const me = { href: '/me', label: 'Me', art: '/assets/navigation/me.png' };

const HIGHLIGHT_CLICKS = 'xp-highlight-clicks', HIGHLIGHT_AFTER_MS = 1000, HIGHLIGHT_UNTIL_CLICKS = 2;
const highlightClicks = () => { try { return Number(localStorage.getItem(HIGHLIGHT_CLICKS) ?? 0); } catch { return 0; } };

/** Main navigation. The XP calculator link gets a "New!" badge 1 s after load until it has been clicked twice (always in development). */
export function NavLinks({ variant }: { variant: 'top' | 'bottom' }) {
  const current = usePathname();
  // Light up the tapped tab right away; the real path takes over once the page arrives.
  const [clicked, setClicked] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(false);
  useEffect(() => setClicked(null), [current]);
  const pathname = clicked ?? current;

  useEffect(() => {
    if (current === xp.href) return;
    if (process.env.NODE_ENV !== 'development' && highlightClicks() >= HIGHLIGHT_UNTIL_CLICKS) return;
    const timer = setTimeout(() => setHighlight(true), HIGHLIGHT_AFTER_MS);
    return () => { clearTimeout(timer); setHighlight(false); };
  }, [current]);

  const open = (href: string) => {
    if (href !== xp.href) return;
    setHighlight(false);
    try { localStorage.setItem(HIGHLIGHT_CLICKS, String(highlightClicks() + 1)); } catch { /* nothing to remember */ }
  };

  const links = variant === 'bottom' ? [...shared, me] : shared;
  return <>{links.map(({ href, label, art }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`) || (href === '/leaderboard' && (pathname.startsWith('/students/') || pathname.startsWith('/piscines')));
    const glowing = highlight && href === xp.href && !active;
    return <Link key={href} href={href} className={cn(active && 'is-active', glowing && 'is-new')} aria-current={active ? 'page' : undefined} aria-label={href === xp.href ? 'XP calculator' : undefined} title={href === xp.href ? 'XP calculator' : undefined}
      onClick={(event) => { open(href); if (!event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) setClicked(href); }}>
      <Image className="nav-art-icon" src={art} alt="" width={28} height={28} sizes="28px" aria-hidden="true"/>
      <span>{label}</span>
      {glowing && <em className="nav-new" aria-label="New feature">New!</em>}
    </Link>;
  })}</>;
}
