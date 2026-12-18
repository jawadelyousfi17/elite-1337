'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** Hidden tabs stop reporting so abandoned sessions expire from the admin list. */
export function OnlineHeartbeat() {
  const path = usePathname();
  useEffect(() => {
    const ping = () => {
      if (document.visibilityState !== 'visible') return;
      void fetch('/api/online', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path }) }).catch(() => undefined);
    };
    ping();
    const timer = setInterval(ping, 30_000);
    document.addEventListener('visibilitychange', ping);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', ping); };
  }, [path]);
  return null;
}
