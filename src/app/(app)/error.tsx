'use client';
import { RotateCcw } from '@/components/icons';
export default function ErrorPage({ reset }: { reset: () => void }) { return <main className="shell empty app-fallback"><h1>Rankings are temporarily unavailable</h1><p className="muted">Please try again shortly.</p><button className="btn" onClick={reset}><RotateCcw size={17} aria-hidden="true"/>Try again</button></main>; }
