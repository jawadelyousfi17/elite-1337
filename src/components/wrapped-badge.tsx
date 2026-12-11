import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth, signIn } from '@/auth';
import { ArrowRight, Sparkle } from '@/components/icons';

/** Navbar badge with the running ring of the old announcements: a round button on small screens, a pill with its name on wide ones. */
export function WrappedNavBadge({ year }: { year: number }) {
  return <Link href="/wrapped" className="wb-nav" data-umami-event="wrapped-open" data-umami-event-where="nav" aria-label={`Open your ${year} Wrapped`} title={`Your ${year} Wrapped`}>
    <Sparkle size={18}/><span>Wrapped {year}</span>
  </Link>;
}

/** Landing pill, styled like the campus promos: signed-in students go straight to their Wrapped, others sign in with 42 first. */
export function WrappedLandingPill({ year }: { year: number }) {
  return <form className="landing-event" action={async () => {
    'use server';
    const session = await auth();
    if (session?.user?.id) redirect('/wrapped');
    await signIn('42', { redirectTo: '/wrapped' });
  }}>
    <button type="submit" className="landing-event-pill wb-land" data-umami-event="wrapped-open" data-umami-event-where="landing" aria-label={`Open your ${year} Wrapped. Sign in with 42.`}>
      <span className="landing-event-logo wb-logo" aria-hidden="true"><Sparkle size={18}/></span>
      <span className="landing-event-label">Your {year} Wrapped</span>
      <span className="landing-event-chip">Open<ArrowRight size={14} weight="bold"/></span>
    </button>
  </form>;
}
